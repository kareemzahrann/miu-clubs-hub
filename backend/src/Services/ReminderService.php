<?php
/**
 * Reminders one day before an event or interview (SR-04).
 *
 * Runs when the app loads its data and sends each reminder only once.
 */
declare(strict_types=1);

final class ReminderService
{
    /**
     * SR-21: one day before an event or a booked interview, each person gets one reminder.
     * Runs whenever the app loads its data (a cron job could call the same function).
     */
    public static function sendDue(): void
    {
        $now = time();
        $soon = $now + 86400;
        $nowDb = now_db();
        $soonDb = (new DateTimeImmutable('+1 day', utc()))->format('Y-m-d H:i:s.v');
        $due = [];
        $events = q_all("SELECT id, title, start_at, location FROM events WHERE status = 'active' AND approval = 'approved' AND start_at BETWEEN ? AND ?", [$nowDb, $soonDb]);
        foreach ($events as $e) {
            $when = (new DateTimeImmutable($e['start_at'], utc()))->setTimezone(local_tz())->format('D H:i');
            foreach (EventRepository::userIds('event_registrations', $e['id']) as $userId) {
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
                    Notifier::notify([$userId], $kind, $title, $body, $link);
                }
            });
        }
    }
}
