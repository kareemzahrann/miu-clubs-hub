<?php
/**
 * Model for events and their registrations (Repository pattern; SR-06 to SR-10, NFR-16).
 *
 * Spot counting, attendee lists and moving the waiting list up when a spot is freed.
 */
declare(strict_types=1);

final class EventRepository
{
    public static function findOrFail(string $id, bool $lock = false): array
    {
        $e = q_one('SELECT * FROM events WHERE id = ?' . ($lock ? ' FOR UPDATE' : ''), [$id]);
        if (!$e) {
            throw new ApiError('Event not found.', 404);
        }
        return $e;
    }

    public static function userIds(string $table, string $eventId): array
    {
        return array_column(q_all("SELECT user_id FROM $table WHERE event_id = ? ORDER BY " . (in_array($table, ['event_registrations', 'event_waitlist'], true) ? 'seq' : 'user_id'), [$eventId]), 'user_id');
    }

    public static function registrationCount(string $eventId): int
    {
        return (int) q_val('SELECT COUNT(*) FROM event_registrations WHERE event_id = ?', [$eventId]);
    }

    /** SR-09: moves students from the waiting list into free spots, in order. */
    public static function promoteWaitlist(array $event): void
    {
        $free = (int) $event['capacity'] - self::registrationCount($event['id']);
        if ($free <= 0) {
            return;
        }
        $moved = array_slice(self::userIds('event_waitlist', $event['id']), 0, $free);
        foreach ($moved as $userId) {
            q('DELETE FROM event_waitlist WHERE event_id = ? AND user_id = ?', [$event['id'], $userId]);
            q('INSERT INTO event_registrations (event_id, user_id) VALUES (?, ?)', [$event['id'], $userId]);
        }
        Notifier::notify($moved, 'event', "You got a spot: {$event['title']}", 'A spot opened up and you were next on the waiting list. You’re now registered.', "/events/{$event['id']}");
    }
}
