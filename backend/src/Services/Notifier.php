<?php
/**
 * Notifications and account e-mails (SR-04, NFR-04) - a Facade over the notifications table, the outbox and the Mailer.
 *
 * Controllers call notify() or sendEmail(); this class stores the message, queues the real e-mail and
 * sends the queue after the action's changes are saved.
 */
declare(strict_types=1);

final class Notifier
{
    /**
     * Create one in-app notification per user. Users who keep e-mail notifications on
     * also get an e-mail copy (marked `emailed`, shown in their inbox).
     */
    public static function notify(array $userIds, string $kind, string $title, string $body, string $link): void
    {
        $userIds = array_values(array_unique(array_filter($userIds)));
        if (!$userIds) {
            return;
        }
        $in = implode(',', array_fill(0, count($userIds), '?'));
        $prefs = q_all("SELECT id, email, email_notifications FROM users WHERE id IN ($in)", $userIds);
        $now = now_db();
        $st = Database::connection()->prepare('INSERT INTO notifications (id, user_id, kind, title, body, link, created_at, is_read, emailed) VALUES (?,?,?,?,?,?,?,0,?)');
        foreach ($prefs as $p) {
            $st->execute([uid('n'), $p['id'], $kind, mb_substr($title, 0, 255), $body, $link, $now, (int) $p['email_notifications']]);
            if ((int) $p['email_notifications'] === 1) {
                // Real e-mail copy (sent after the response by self::deliverLater(), when mail is enabled).
                self::$queue[] = [$p['email'], mb_substr($title, 0, 255), $body, $link, 'notification'];
            }
        }
    }

    /**
     * Account e-mail (activation, password reset). Always stored in the emails table (shown in the
     * demo inbox in demo mode). When mail is enabled in config, it is also really sent to the address,
     * but only after the action's database changes are saved: call self::deliver() after the transaction.
     */
    public static function sendEmail(array $user, string $subject, string $body, ?string $link = null): void
    {
        q('INSERT INTO emails (id, to_addr, user_id, subject, body, link, sent_at) VALUES (?,?,?,?,?,?,?)', [
            uid('mail'), $user['email'], $user['id'], $subject, $body, $link, now_db(),
        ]);
        self::$queue[] = [$user['email'], $subject, $body, $link, 'account'];
    }

    /** E-mails waiting to be sent by deliver() (filled during an action, sent after its changes are saved). */
    public static array $queue = [];

    /** True when real e-mail sending is switched on in config. */
    public static function mailEnabled(): bool
    {
        $m = config('mail');
        // On only when an account is filled in, so a half-finished setup never blocks sign-up.
        return !empty($m['enabled']) && ($m['username'] ?? '') !== '' && ($m['password'] ?? '') !== '';
    }

    /**
     * Sends the queued e-mails. Returns null when all were sent (or sending is off),
     * otherwise the first error message.
     */
    public static function deliver(): ?string
    {
        $q = &self::$queue;
        $items = $q;
        $q = [];
        if (!self::mailEnabled()) {
            return null;
        }
        $messages = [];
        foreach ($items as [$to, $subject, $body, $link, $type]) {
            // The built-in demo accounts have made-up addresses in the real MIU format (and the office
            // and club addresses may be real mailboxes), so they never get real e-mail. Their copies
            // are still in the demo inbox.
            if (!empty(config('mail')['skip_demo_accounts']) && self::isDemoAddress($to)) {
                Mailer::log("skipped $to (built-in demo account): $subject");
                continue;
            }
            $never = (string) (config('mail')['never_send_pattern'] ?? '');
            if ($never !== '' && @preg_match($never, $to)) {
                Mailer::log("skipped $to (test account): $subject");
                continue;
            }
            $url = $link ? self::appUrl($link) : null;
            $foot = $type === 'notification' ? "\nYou get these e-mails because e-mail notifications are on in your profile.\n" : '';
            $text = $body . ($url ? "\n\n$url\n" : "\n") . $foot . "\n— MIU Clubs Hub, Student Activities Office\n";
            $messages[] = [$to, $subject, $text, self::emailHtml($subject, $body, $url, $type)];
        }
        return Mailer::sendAll($messages);
    }

    /** True for an e-mail address of one of the built-in demo accounts (from backend/database/seed.json). */
    public static function isDemoAddress(string $email): bool
    {
        static $set = null;
        if ($set === null) {
            $seed = json_decode((string) @file_get_contents(__DIR__ . '/../../database/seed.json'), true);
            $set = array_fill_keys(array_map('strtolower', array_column($seed['users'] ?? [], 'email')), true);
        }
        return isset($set[strtolower(trim($email))]);
    }

    /** Sends any queued e-mails after the answer has gone to the browser, so the page never waits for them. */
    public static function deliverLater(): void
    {
        $q = &self::$queue;
        if (!$q || !self::mailEnabled()) {
            $q = [];
            return;
        }
        ignore_user_abort(true);
        set_time_limit(120);
        if (function_exists('fastcgi_finish_request')) {
            fastcgi_finish_request();
        } else {
            while (ob_get_level() > 0) {
                ob_end_flush();
            }
            flush();
        }
        self::deliver();
    }

    /**
     * Full address of a page in the app, e.g. "/activate/abc" -> "http://localhost/miu-clubs-hub/#/activate/abc".
     * Uses config 'app_url' when set; otherwise works it out from the current request.
     */
    private static function appUrl(string $route): string
    {
        $base = rtrim((string) (config('app_url') ?? ''), '/');
        if ($base === '') {
            $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
            $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
            $path = (string) parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH);
            $cut = strpos($path, '/api');
            $base = ($https ? 'https' : 'http') . "://$host" . rtrim($cut === false ? '' : substr($path, 0, $cut), '/');
        }
        return "$base/#" . (str_starts_with($route, '/') ? $route : "/$route");
    }

    /** Simple, mail-client-friendly HTML version of an account e-mail. */
    public static function emailHtml(string $subject, string $body, ?string $url, string $type = 'account'): string
    {
        $h = static fn(string $s) => htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
        $button = $url
            ? '<p style="margin:28px 0"><a href="' . $h($url) . '" style="background:#A51C30;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:600;display:inline-block">'
                . $h($type === 'notification' ? 'Open MIU Clubs Hub' : (str_contains($subject, 'password') ? 'Choose a new password' : 'Activate my account')) . '</a></p>'
                . '<p style="color:#64748b;font-size:13px">If the button doesn’t work, copy this link into your browser:<br><a href="' . $h($url) . '" style="color:#2E4A7A;word-break:break-all">' . $h($url) . '</a></p>'
            : '';
        return '<!DOCTYPE html><html><body style="margin:0;background:#f4f6fa;font-family:Arial,Helvetica,sans-serif">'
            . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 12px">'
            . '<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:12px;overflow:hidden">'
            . '<tr><td style="background:#10284B;color:#fff;padding:18px 28px;font-size:18px;font-weight:700">MIU Clubs Hub</td></tr>'
            . '<tr><td style="padding:28px;color:#0f172a;font-size:15px;line-height:1.6">'
            . '<h1 style="font-size:20px;margin:0 0 12px">' . $h($subject) . '</h1><p style="margin:0">' . $h($body) . '</p>' . $button
            . '</td></tr><tr><td style="padding:16px 28px;background:#f8fafc;color:#94a3b8;font-size:12px">Student Activities Office, Misr International University'
            . ($type === 'notification' ? '<br>You get these e-mails because e-mail notifications are on in your profile.' : '') . '</td></tr>'
            . '</table></td></tr></table></body></html>';
    }

    public static function firstName(string $name): string
    {
        return explode(' ', trim($name))[0] ?? $name;
    }

    /**
     * E-mail limits for sign-up, resend-activation and password-reset (only when real e-mail is on).
     * Returns null when allowed, 'ip' when this network sent too many requests, or 'address' when this
     * address already got too many account e-mails in the last hour. Records the request.
     */
    public static function requestLimit(string $kind, string $email): ?string
    {
        if (!self::mailEnabled()) {
            return null;
        }
        $m = config('mail');
        $never = (string) ($m['never_send_pattern'] ?? '');
        if ($never !== '' && @preg_match($never, $email)) {
            return null; // test accounts never get real e-mail
        }
        $ip = substr((string) ($_SERVER['REMOTE_ADDR'] ?? 'cli'), 0, 45);
        $since = (new DateTimeImmutable('-1 hour', utc()))->format('Y-m-d H:i:s.v');
        q('DELETE FROM mail_requests WHERE requested_at < ?', [$since]);
        if ((int) q_val('SELECT COUNT(*) FROM mail_requests WHERE ip = ? AND requested_at > ?', [$ip, $since]) >= (int) ($m['max_requests_per_ip_per_hour'] ?? 10)) {
            return 'ip';
        }
        q('INSERT INTO mail_requests (ip, kind, requested_at) VALUES (?,?,?)', [$ip, $kind, now_db()]);
        if ((int) q_val('SELECT COUNT(*) FROM emails WHERE to_addr = ? AND sent_at > ?', [strtolower($email), $since]) >= (int) ($m['max_per_address_per_hour'] ?? 3)) {
            return 'address';
        }
        return null;
    }
}
