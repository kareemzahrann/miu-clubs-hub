<?php
/**
 * Controller for the Events module: creating, editing, cancelling and approving events (SR-06, SR-07).
 */
declare(strict_types=1);

final class EventController
{
    public const TYPES = ['Workshop', 'Competition', 'Seminar', 'Networking', 'Social'];

    /** Validates the event form. $partial = only the given keys (editing). */
    private static function cleanInput(array $input, bool $partial): array
    {
        $out = [];
        $has = fn($k) => !$partial || array_key_exists($k, $input);
        if ($has('title')) {
            $out['title'] = Validator::string($input, 'title', 200, true, 'Title');
            if (mb_strlen($out['title']) < 5) {
                throw new ApiError('Give the event a clear title (at least 5 characters).');
            }
        }
        if ($has('type')) {
            $out['type'] = Validator::oneOf($input['type'] ?? '', self::TYPES, 'event type');
        }
        if ($has('summary')) {
            $out['summary'] = Validator::string($input, 'summary', 500, true, 'Summary');
            if (mb_strlen($out['summary']) < 10) {
                throw new ApiError('Add a one-line summary (at least 10 characters).');
            }
        }
        if ($has('description')) {
            $out['description'] = Validator::string($input, 'description', 10000, true, 'Description');
            if (mb_strlen($out['description']) < 30) {
                throw new ApiError('Describe the event in at least 30 characters.');
            }
        }
        if ($has('image')) {
            $img = Validator::string($input, 'image', 500, false, 'Image');
            if ($img !== '' && !Validator::isUrl($img)) {
                throw new ApiError('The image must be a link starting with https://');
            }
            $out['image'] = $img;
        }
        if ($has('location')) {
            $out['location'] = Validator::string($input, 'location', 200, true, 'Venue');
        }
        if ($has('capacity')) {
            $cap = $input['capacity'] ?? null;
            if (!is_numeric($cap) || (int) $cap != $cap || $cap < 1 || $cap > 2000) {
                throw new ApiError('Capacity must be a whole number between 1 and 2000.');
            }
            $out['capacity'] = (int) $cap;
        }
        foreach (['start' => 'start_at', 'end' => 'end_at', 'registrationDeadline' => 'registration_deadline'] as $k => $col) {
            if ($has($k)) {
                $out[$col] = iso_to_db((string) ($input[$k] ?? ''), $k === 'registrationDeadline' ? 'registration deadline' : "$k time");
                if ($out[$col] === null) {
                    throw new ApiError('Choose the event date and times.');
                }
            }
        }
        if ($has('schedule')) {
            $schedule = [];
            foreach (Validator::array($input, 'schedule') as $item) {
                if (is_array($item) && trim((string) ($item['title'] ?? '')) !== '') {
                    $schedule[] = ['time' => mb_substr(trim((string) ($item['time'] ?? '')), 0, 20), 'title' => mb_substr(trim((string) $item['title']), 0, 200)];
                }
            }
            $out['schedule'] = jenc(array_slice($schedule, 0, 30));
        }
        if ($has('allowCancel')) {
            $out['allow_cancel'] = empty($input['allowCancel']) ? 0 : 1;
        }
        return $out;
    }

    private static function checkTimes(array $e): void
    {
        if (ts($e['end_at']) <= ts($e['start_at'])) {
            throw new ApiError('End time must be after the start time.');
        }
        if (ts($e['registration_deadline']) > ts($e['start_at'])) {
            throw new ApiError('Registration must close before the event starts.');
        }
    }

    /** UR-10 / SR-06: events are published as soon as the club manager saves them. */
    public function createEvent(array $in)
    {
        $input = is_array($in['input'] ?? null) ? $in['input'] : [];
        $clubId = Validator::string($input, 'clubId', 40, true, 'Club');
        Auth::requireClubManager($clubId, 'You can only create events for your own club.');
        $club = ClubRepository::findOrFail($clubId);
        $e = self::cleanInput($input, false);
        self::checkTimes($e);
        if (ts($e['start_at']) < time()) {
            throw new ApiError('The event must be in the future.');
        }
        if (ts($e['registration_deadline']) < time()) {
            throw new ApiError('Registration must close today or later.');
        }
        $id = uid('ev');
        tx(function () use ($id, $club, $e) {
            q('INSERT INTO events (id, club_id, title, type, summary, description, image, start_at, end_at, location, capacity, registration_deadline, schedule, allow_cancel, approval, status, created_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,\'approved\',\'active\',?)', [
                $id, $club['id'], $e['title'], $e['type'], $e['summary'], $e['description'], $e['image'], $e['start_at'], $e['end_at'],
                $e['location'], $e['capacity'], $e['registration_deadline'], $e['schedule'], $e['allow_cancel'], now_db(),
            ]);
            $members = array_column(q_all('SELECT user_id FROM memberships WHERE club_id = ?', [$club['id']]), 'user_id');
            Notifier::notify($members, 'event', "New event from {$club['name']}", $e['title'], "/events/$id");
            ActivityLog::record("{$club['name']} published “{$e['title']}”");
        });
        return $id;
    }

    /** SR-21: registered and waiting students are told when key details change. */
    public function updateEvent(array $in)
    {
        return tx(function () use ($in) {
            $ev = EventRepository::findOrFail(Validator::string($in, 'id', 40), true);
            Auth::requireClubManager($ev['club_id'], 'You can only edit your own club’s events.');
            if ($ev['status'] === 'cancelled') {
                throw new ApiError('This event was cancelled and can’t be edited.');
            }
            $patch = self::cleanInput(is_array($in['patch'] ?? null) ? $in['patch'] : [], true);
            if (!$patch) {
                return null;
            }
            $regs = EventRepository::registrationCount($ev['id']);
            if (isset($patch['capacity']) && $patch['capacity'] < $regs) {
                throw new ApiError("Capacity can’t be lower than the $regs students already registered.");
            }
            $merged = array_merge($ev, $patch);
            self::checkTimes($merged);
            // A date that is changed can't be moved into the past; unchanged dates of a past event are kept.
            $labels = ['start_at' => 'The new start time', 'end_at' => 'The new end time', 'registration_deadline' => 'The new registration closing time'];
            foreach ($labels as $k => $label) {
                if (isset($patch[$k]) && ts($patch[$k]) !== ts($ev[$k]) && ts($patch[$k]) < time()) {
                    throw new ApiError("$label can’t be in the past.");
                }
            }
            $keyChange = false;
            foreach (['title', 'start_at', 'end_at', 'location'] as $k) {
                if (isset($patch[$k]) && self::compareValue($patch[$k], $k) !== self::compareValue($ev[$k], $k)) {
                    $keyChange = true;
                }
            }
            $sets = implode(', ', array_map(fn($c) => "$c = ?", array_keys($patch)));
            q("UPDATE events SET $sets WHERE id = ?", [...array_values($patch), $ev['id']]);
            $people = array_merge(EventRepository::userIds('event_registrations', $ev['id']), EventRepository::userIds('event_waitlist', $ev['id']));
            EventRepository::promoteWaitlist($merged);
            if ($keyChange) {
                Notifier::notify($people, 'event', "Event updated: {$merged['title']}", 'The date, time, place or title changed. Check the latest details.', "/events/{$ev['id']}");
            }
            return null;
        });
    }

    /** Compare values of a column; dates are compared as instants. */
    private static function compareValue(string $v, string $col)
    {
        return str_ends_with($col, '_at') ? ts($v) : $v;
    }

    /** UR-10: cancel an event; everyone registered or waiting is notified (SR-21). */
    public function cancelEvent(array $in)
    {
        $ev = EventRepository::findOrFail(Validator::string($in, 'id', 40));
        Auth::requireClubManager($ev['club_id'], 'You can only cancel your own club’s events.');
        if ($ev['status'] === 'cancelled') {
            return null;
        }
        $club = ClubRepository::findOrFail($ev['club_id']);
        tx(function () use ($ev, $club) {
            q("UPDATE events SET status = 'cancelled' WHERE id = ?", [$ev['id']]);
            $people = array_merge(EventRepository::userIds('event_registrations', $ev['id']), EventRepository::userIds('event_waitlist', $ev['id']));
            Notifier::notify($people, 'event', "Event cancelled: {$ev['title']}", "{$club['name']} cancelled this event.", "/events/{$ev['id']}");
            ActivityLog::record("{$club['name']} cancelled “{$ev['title']}”");
        });
        return null;
    }

    public function setEventApproval(array $in)
    {
        Auth::requireAdmin();
        $ev = EventRepository::findOrFail(Validator::string($in, 'id', 40));
        q('UPDATE events SET approval = ? WHERE id = ?', [Validator::oneOf($in['approval'] ?? '', ['approved', 'pending', 'rejected'], 'approval'), $ev['id']]);
        return null;
    }
}
