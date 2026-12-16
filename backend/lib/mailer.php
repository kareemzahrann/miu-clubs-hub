<?php
/**
 * Sends real e-mail through an SMTP server (Gmail, Outlook/Office 365, the university mail server, ...).
 * No extra packages needed: a small SMTP client using PHP's openssl extension (on by default in XAMPP).
 *
 * Turn it on in backend/config.local.php (see config.local.example.php):
 *   'mail' => ['enabled' => true, 'host' => 'smtp.gmail.com', 'port' => 587, 'secure' => 'tls',
 *              'username' => 'you@gmail.com', 'password' => 'your app password', 'from' => 'you@gmail.com']
 */
declare(strict_types=1);

final class MailError extends RuntimeException
{
}

/**
 * Sends messages over one connection. Each message: [to, subject, text, html].
 * Returns null when all were sent, or the first error message. Every result is written to
 * backend/storage/mail.log, so a broken mail setting never breaks the site.
 */
function smtp_send_all(array $messages, ?array $settings = null): ?string
{
    if (!$messages) {
        return null;
    }
    $m = $settings ?? config('mail');
    $from = (string) ($m['from'] ?: $m['username']);
    $name = (string) ($m['from_name'] ?? 'MIU Clubs Hub');
    try {
        $s = new SmtpClient($m);
    } catch (Throwable $e) {
        mail_log('FAILED to connect: ' . $e->getMessage() . ' (' . count($messages) . ' e-mail(s) not sent)');
        return $e->getMessage();
    }
    $error = null;
    foreach ($messages as [$to, $subject, $text, $html]) {
        try {
            if (!filter_var($to, FILTER_VALIDATE_EMAIL)) {
                throw new MailError("Invalid recipient address $to");
            }
            $s->send($from, $name, $to, $subject, $text, $html);
            mail_log("sent to $to: $subject");
        } catch (Throwable $e) {
            mail_log("FAILED to $to: $subject — " . $e->getMessage());
            $error ??= $e->getMessage();
            if (!$s->alive()) {
                break;
            }
            $s->reset();
        }
    }
    $s->close();
    return $error;
}

function mail_log(string $line): void
{
    $dir = __DIR__ . '/../storage';
    // Local university time (config 'timezone'), the same in the web server and the setup tool.
    $now = (new DateTimeImmutable('now', new DateTimeZone((string) (config('timezone') ?: 'UTC'))))->format('Y-m-d H:i:s');
    @file_put_contents("$dir/mail.log", "[$now] $line\n", FILE_APPEND);
}

final class SmtpClient
{
    /** @var resource */
    private $sock;
    private array $m;

    public function __construct(array $m)
    {
        $this->m = $m;
        $host = (string) ($m['host'] ?? '');
        $port = (int) ($m['port'] ?? 587);
        $secure = strtolower((string) ($m['secure'] ?? 'tls')); // 'ssl' (port 465), 'tls' (STARTTLS, port 587) or 'none'
        if ($host === '') {
            throw new MailError('Mail is enabled but no SMTP host is set.');
        }
        if ($secure !== 'none' && !extension_loaded('openssl')) {
            throw new MailError('PHP openssl extension is off. In XAMPP enable extension=openssl in php.ini.');
        }
        $ctx = stream_context_create(['ssl' => $this->sslOptions()]);
        $target = ($secure === 'ssl' ? 'ssl://' : 'tcp://') . "$host:$port";
        $sock = @stream_socket_client($target, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $ctx);
        if (!$sock) {
            throw new MailError("Cannot connect to $host:$port ($errstr). Check the host, port and your internet connection.");
        }
        stream_set_timeout($sock, 20);
        $this->sock = $sock;
        $this->expect([220]);
        $this->ehlo();
        if ($secure === 'tls') {
            $this->cmd('STARTTLS', [220]);
            if (!@stream_socket_enable_crypto($sock, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT)) {
                throw new MailError('Secure connection (STARTTLS) failed.');
            }
            $this->ehlo();
        }
        $user = (string) ($m['username'] ?? '');
        if ($user !== '') {
            $this->cmd('AUTH LOGIN', [334]);
            $this->cmd(base64_encode($user), [334]);
            $this->cmd(base64_encode((string) ($m['password'] ?? '')), [235], 'Login to the mail server failed. For Gmail use an App Password, not your normal password.');
        }
    }

    private function sslOptions(): array
    {
        $self = !empty($this->m['allow_self_signed']); // only for local testing
        return ['verify_peer' => !$self, 'verify_peer_name' => !$self, 'allow_self_signed' => $self];
    }

    private function ehlo(): void
    {
        $this->cmd('EHLO ' . (gethostname() ?: 'localhost'), [250]);
    }

    public function send(string $from, string $fromName, string $to, string $subject, string $text, string $html): void
    {
        $this->cmd("MAIL FROM:<$from>", [250]);
        $this->cmd("RCPT TO:<$to>", [250, 251], "The mail server refused the address $to.");
        $this->cmd('DATA', [354]);
        $boundary = 'b' . bin2hex(random_bytes(8));
        $domain = substr(strrchr($from, '@') ?: '@localhost', 1);
        $headers = [
            'Date: ' . date(DATE_RFC2822),
            'From: ' . $this->encodeHeader($fromName) . " <$from>",
            "To: <$to>",
            'Subject: ' . $this->encodeHeader($subject),
            'Message-ID: <' . bin2hex(random_bytes(12)) . "@$domain>",
            'MIME-Version: 1.0',
            "Content-Type: multipart/alternative; boundary=\"$boundary\"",
        ];
        $body = "--$boundary\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($text))
            . "--$boundary\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($html))
            . "--$boundary--\r\n";
        // Lines starting with "." must be doubled (SMTP rule); base64 bodies never start with ".".
        $data = implode("\r\n", $headers) . "\r\n\r\n" . preg_replace('/^\./m', '..', $body);
        fwrite($this->sock, $data . "\r\n.\r\n");
        $this->expect([250], 'The mail server did not accept the message.');
    }

    public function alive(): bool
    {
        return is_resource($this->sock) && !feof($this->sock);
    }

    /** Abandon a half-sent message so the next one can start. */
    public function reset(): void
    {
        try {
            $this->cmd('RSET', [250]);
        } catch (Throwable) {
        }
    }

    public function close(): void
    {
        if ($this->alive()) {
            try {
                $this->cmd('QUIT', [221, 250]);
            } catch (Throwable) {
            }
            fclose($this->sock);
        }
    }

    private function encodeHeader(string $v): string
    {
        return preg_match('/[^\x20-\x7E]/', $v) ? '=?UTF-8?B?' . base64_encode($v) . '?=' : $v;
    }

    private function cmd(string $line, array $ok, ?string $hint = null): string
    {
        fwrite($this->sock, $line . "\r\n");
        return $this->expect($ok, $hint);
    }

    private function expect(array $ok, ?string $hint = null): string
    {
        $all = '';
        while (($l = fgets($this->sock, 1024)) !== false) {
            $all .= $l;
            if (strlen($l) < 4 || $l[3] !== '-') {
                break;
            }
        }
        $code = (int) substr($all, 0, 3);
        if (!in_array($code, $ok, true)) {
            $reply = trim(preg_replace('/\s+/', ' ', $all) ?: 'no reply (timed out)');
            throw new MailError(($hint ? "$hint " : '') . "Server said: $reply");
        }
        return $all;
    }
}
