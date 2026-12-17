<?php
/**
 * Sends real e-mail through SMTP and writes the mail log (NFR-04).
 *
 * Uses a MailTransport (Strategy pattern); SmtpTransport is the implementation used with Gmail or Office 365.
 */
declare(strict_types=1);

final class Mailer
{
    /**
     * Sends messages over one connection. Each message: [to, subject, text, html].
     * Returns null when all were sent, or the first error message. Every result is written to
     * backend/storage/mail.log, so a broken mail setting never breaks the site.
     */
    public static function sendAll(array $messages, ?array $settings = null): ?string
    {
        if (!$messages) {
            return null;
        }
        $m = $settings ?? config('mail');
        $from = (string) ($m['from'] ?: $m['username']);
        $name = (string) ($m['from_name'] ?? 'MIU Clubs Hub');
        try {
            $s = self::transport($m);
        } catch (Throwable $e) {
            self::log('FAILED to connect: ' . $e->getMessage() . ' (' . count($messages) . ' e-mail(s) not sent)');
            return $e->getMessage();
        }
        $error = null;
        foreach ($messages as [$to, $subject, $text, $html]) {
            try {
                if (!filter_var($to, FILTER_VALIDATE_EMAIL)) {
                    throw new MailError("Invalid recipient address $to");
                }
                $s->send($from, $name, $to, $subject, $text, $html);
                self::log("sent to $to: $subject");
            } catch (Throwable $e) {
                self::log("FAILED to $to: $subject — " . $e->getMessage());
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

    public static function log(string $line): void
    {
        $dir = __DIR__ . '/../../../storage';
        // Local university time (config 'timezone'), the same in the web server and the setup tool.
        $now = (new DateTimeImmutable('now', new DateTimeZone((string) (config('timezone') ?: 'UTC'))))->format('Y-m-d H:i:s');
        @file_put_contents("$dir/mail.log", "[$now] $line\n", FILE_APPEND);
    }

    /** Chooses the transport for the configured mail settings (only SMTP for now). */
    private static function transport(array $settings): MailTransport
    {
        return new SmtpTransport($settings);
    }
}
