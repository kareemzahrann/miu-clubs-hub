<?php
/**
 * Controller: administrator tools - account status, demo reset and the demo inbox.
 */
declare(strict_types=1);

final class AdminController
{
    /** The administrator suspends or re-activates accounts. */
    public function setUserStatus(array $in)
    {
        $admin = Auth::requireAdmin();
        $id = Validator::string($in, 'id', 40);
        $status = Validator::oneOf($in['status'] ?? '', ['active', 'suspended'], 'status');
        $target = q_one('SELECT id, name, role FROM users WHERE id = ?', [$id]);
        if (!$target) {
            throw new ApiError('User not found.', 404);
        }
        if ($target['id'] === $admin['id'] || $target['role'] === 'platform_admin') {
            throw new ApiError('Administrator accounts can’t be suspended here.');
        }
        tx(function () use ($target, $status) {
            q('UPDATE users SET status = ? WHERE id = ?', [$status, $target['id']]);
            ActivityLog::record("{$target['name']}’s account was " . ($status === 'suspended' ? 'suspended' : 're-activated') . ' by the Student Activities Office');
        });
        return null;
    }

    /** Demo mode: restore the original sample data. */
    public function resetDemo(array $in)
    {
        if (!config('demo_mode')) {
            throw new ApiError('Resetting data is turned off on this server.', 403);
        }
        // Only the administrator: a reset reloads the sample clubs, posts, events and applications for everyone.
        // Accounts people signed up with (and clubs the administrator added) are kept.
        Auth::requireAdmin();
        require_once __DIR__ . '/../../database/seeder.php';
        seed_database();
        return null;
    }

    /**
     * Demo inbox: the e-mails sent to an address (account e-mails + e-mail copies of notifications).
     * There is no mail server in the demo, so this is how activation and reset links are delivered.
     */
    public function mailbox(array $in)
    {
        if (!config('demo_mode')) {
            throw new ApiError('The demo inbox is turned off on this server.', 403);
        }
        $to = mb_strtolower(trim((string) ($_GET['to'] ?? $in['to'] ?? '')));
        if ($to === '') {
            return [];
        }
        // When real e-mail is on, people's messages (with activation and password-reset links) go to their
        // own inbox only. The demo inbox then shows just the built-in demo accounts.
        if (Notifier::mailEnabled() && !Notifier::isDemoAddress($to)) {
            throw new ApiError('E-mails for this address are sent to the real inbox. Check your e-mail (and the Spam folder).', 403);
        }
        $mails = [];
        foreach (q_all('SELECT * FROM emails WHERE to_addr = ? ORDER BY sent_at DESC LIMIT 100', [$to]) as $m) {
            $mails[] = ['id' => $m['id'], 'subject' => $m['subject'], 'body' => $m['body'], 'link' => $m['link'], 'at' => db_to_iso($m['sent_at'])];
        }
        $u = q_one('SELECT id FROM users WHERE email = ?', [$to]);
        if ($u) {
            foreach (q_all('SELECT * FROM notifications WHERE user_id = ? AND emailed = 1 ORDER BY created_at DESC LIMIT 100', [$u['id']]) as $n) {
                $mails[] = ['id' => $n['id'], 'subject' => $n['title'], 'body' => $n['body'], 'link' => $n['link'], 'at' => db_to_iso($n['created_at'])];
            }
        }
        usort($mails, fn($a, $b) => strcmp($b['at'], $a['at']));
        return $mails;
    }
}
