<?php
/**
 * Notifications, the platform administrator's tools, the demo inbox and demo reset.
 */
declare(strict_types=1);

function own_notification(string $id): void
{
    $u = require_user();
    if (!q_val('SELECT 1 FROM notifications WHERE id = ? AND user_id = ?', [$id, $u['id']])) {
        throw new ApiError('Notification not found.', 404);
    }
}

function action_markRead(array $in)
{
    $id = str_in($in, 'id', 40);
    own_notification($id);
    q('UPDATE notifications SET is_read = 1 WHERE id = ?', [$id]);
    return null;
}

function action_markUnread(array $in)
{
    $id = str_in($in, 'id', 40);
    own_notification($id);
    q('UPDATE notifications SET is_read = 0 WHERE id = ?', [$id]);
    return null;
}

function action_markAllRead(array $in)
{
    $u = require_user();
    q('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [$u['id']]);
    return null;
}

function action_deleteNotification(array $in)
{
    $id = str_in($in, 'id', 40);
    own_notification($id);
    q('DELETE FROM notifications WHERE id = ?', [$id]);
    return null;
}

/** The administrator suspends or re-activates accounts. */
function action_setUserStatus(array $in)
{
    $admin = require_platform_admin();
    $id = str_in($in, 'id', 40);
    $status = one_of($in['status'] ?? '', ['active', 'suspended'], 'status');
    $target = q_one('SELECT id, name, role FROM users WHERE id = ?', [$id]);
    if (!$target) {
        throw new ApiError('User not found.', 404);
    }
    if ($target['id'] === $admin['id'] || $target['role'] === 'platform_admin') {
        throw new ApiError('Administrator accounts can’t be suspended here.');
    }
    tx(function () use ($target, $status) {
        q('UPDATE users SET status = ? WHERE id = ?', [$status, $target['id']]);
        log_activity("{$target['name']}’s account was " . ($status === 'suspended' ? 'suspended' : 're-activated') . ' by the Student Activities Office');
    });
    return null;
}

/** Demo mode: restore the original sample data. */
function action_resetDemo(array $in)
{
    if (!config('demo_mode')) {
        throw new ApiError('Resetting data is turned off on this server.', 403);
    }
    // Only the administrator: a reset reloads the sample clubs, posts, events and applications for everyone.
    // Accounts people signed up with (and clubs the administrator added) are kept.
    require_platform_admin();
    require_once __DIR__ . '/../database/seeder.php';
    seed_database();
    return null;
}

/**
 * Demo inbox: the e-mails sent to an address (account e-mails + e-mail copies of notifications).
 * There is no mail server in the demo, so this is how activation and reset links are delivered.
 */
function action_mailbox(array $in)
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
    if (mail_enabled() && !is_demo_address($to)) {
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

/**
 * SR-21: one day before an event or a booked interview, each person gets one reminder.
 * Runs whenever the app loads its data (a cron job could call the same function).
 */
function send_due_reminders(): void
{
    $now = time();
    $soon = $now + 86400;
    $nowDb = now_db();
    $soonDb = (new DateTimeImmutable('+1 day', utc()))->format('Y-m-d H:i:s.v');
    $due = [];
    $events = q_all("SELECT id, title, start_at, location FROM events WHERE status = 'active' AND approval = 'approved' AND start_at BETWEEN ? AND ?", [$nowDb, $soonDb]);
    foreach ($events as $e) {
        $when = (new DateTimeImmutable($e['start_at'], utc()))->setTimezone(local_tz())->format('D H:i');
        foreach (event_user_ids('event_registrations', $e['id']) as $userId) {
            $due[] = ["ev:{$e['id']}:$userId", $userId, 'event', "Tomorrow: {$e['title']}", "$when · {$e['location']}", "/events/{$e['id']}"];
        }
    }
    $apps = q_all("SELECT a.id, a.user_id, a.interview, c.name AS club FROM applications a JOIN clubs c ON c.id = a.club_id WHERE a.status = 'interview_scheduled' AND a.interview IS NOT NULL");
    foreach ($apps as $a) {
        $iv = jdec_arr($a['interview']);
        if (empty($iv['date']) || empty($iv['startTime'])) {
            continue;
        }
        $t = local_ts($iv['date'], $iv['startTime']);
        if ($t >= $now && $t <= $soon) {
            $due[] = ["iv:{$a['id']}", $a['user_id'], 'interview', "Interview reminder: {$a['club']}", "{$iv['date']} at {$iv['startTime']}", '/applications'];
        }
    }
    if (!$due) {
        return;
    }
    $sent = array_flip(array_column(q_all('SELECT reminder_key FROM reminders_sent'), 'reminder_key'));
    foreach ($due as [$key, $userId, $kind, $title, $body, $link]) {
        if (isset($sent[$key])) {
            continue;
        }
        tx(function () use ($key, $userId, $kind, $title, $body, $link) {
            // INSERT IGNORE makes this safe if two requests run it at the same time.
            if (q('INSERT IGNORE INTO reminders_sent (reminder_key, sent_at) VALUES (?, ?)', [$key, now_db()])->rowCount()) {
                notify([$userId], $kind, $title, $body, $link);
            }
        });
    }
}
