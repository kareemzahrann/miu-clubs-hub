<?php
/**
 * Notifications (UR-03), account e-mails and the activity log.
 */
declare(strict_types=1);

/**
 * Create one in-app notification per user. Users who keep e-mail notifications on
 * also get an e-mail copy (marked `emailed`, shown in their inbox).
 */
function notify(array $userIds, string $kind, string $title, string $body, string $link): void
{
    $userIds = array_values(array_unique(array_filter($userIds)));
    if (!$userIds) {
        return;
    }
    $in = implode(',', array_fill(0, count($userIds), '?'));
    $prefs = q_all("SELECT id, email_notifications FROM users WHERE id IN ($in)", $userIds);
    $now = now_db();
    $st = db()->prepare('INSERT INTO notifications (id, user_id, kind, title, body, link, created_at, is_read, emailed) VALUES (?,?,?,?,?,?,?,0,?)');
    foreach ($prefs as $p) {
        $st->execute([uid('n'), $p['id'], $kind, mb_substr($title, 0, 255), $body, $link, $now, (int) $p['email_notifications']]);
    }
}

/**
 * Account e-mail (activation, password reset). Stored in the outbox table; in demo mode
 * it is shown in the demo inbox. On a real server, also send it here with mail()/SMTP.
 */
function send_email(array $user, string $subject, string $body, ?string $link = null): void
{
    q('INSERT INTO emails (id, to_addr, user_id, subject, body, link, sent_at) VALUES (?,?,?,?,?,?,?)', [
        uid('mail'), $user['email'], $user['id'], $subject, $body, $link, now_db(),
    ]);
}

function log_activity(string $text): void
{
    q('INSERT INTO activity_log (id, text, at) VALUES (?,?,?)', [uid('act'), mb_substr($text, 0, 500), now_db()]);
}

/** IDs of the club manager accounts of a club. */
function managers_of(string $clubId): array
{
    return array_column(q_all("SELECT id FROM users WHERE role = 'club_admin' AND managed_club_id = ? AND status = 'active'", [$clubId]), 'id');
}

function club_or_fail(string $clubId): array
{
    $c = q_one('SELECT * FROM clubs WHERE id = ?', [$clubId]);
    if (!$c) {
        throw new ApiError('Club not found.', 404);
    }
    return $c;
}

function first_name(string $name): string
{
    return explode(' ', trim($name))[0] ?? $name;
}
