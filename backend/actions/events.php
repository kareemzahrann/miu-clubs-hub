<?php
/**
 * Events (SR-05 … SR-10, UR-05, UR-10, SR-21): create/edit/cancel, registration,
 * waiting list with automatic promotion, attendance confirmation and check-in.
 */
declare(strict_types=1);

const EVENT_TYPES = ['Workshop', 'Competition', 'Seminar', 'Networking', 'Social'];

function event_or_fail(string $id, bool $lock = false): array
{
    $e = q_one('SELECT * FROM events WHERE id = ?' . ($lock ? ' FOR UPDATE' : ''), [$id]);
    if (!$e) {
        throw new ApiError('Event not found.', 404);
    }
    return $e;
}

function event_user_ids(string $table, string $eventId): array
{
    return array_column(q_all("SELECT user_id FROM $table WHERE event_id = ? ORDER BY " . (in_array($table, ['event_registrations', 'event_waitlist'], true) ? 'seq' : 'user_id'), [$eventId]), 'user_id');
}

function registration_count(string $eventId): int
{
    return (int) q_val('SELECT COUNT(*) FROM event_registrations WHERE event_id = ?', [$eventId]);
}

/** SR-09: moves students from the waiting list into free spots, in order. */
function promote_waitlist(array $event): void
{
    $free = (int) $event['capacity'] - registration_count($event['id']);
    if ($free <= 0) {
        return;
    }
    $moved = array_slice(event_user_ids('event_waitlist', $event['id']), 0, $free);
    foreach ($moved as $userId) {
        q('DELETE FROM event_waitlist WHERE event_id = ? AND user_id = ?', [$event['id'], $userId]);
        q('INSERT INTO event_registrations (event_id, user_id) VALUES (?, ?)', [$event['id'], $userId]);
    }
    notify($moved, 'event', "You got a spot: {$event['title']}", 'A spot opened up and you were next on the waiting list. You’re now registered.', "/events/{$event['id']}");
}

/** Validates the event form. $partial = only the given keys (editing). */
function clean_event_input(array $input, bool $partial): array
{
    $out = [];
    $has = fn($k) => !$partial || array_key_exists($k, $input);
    if ($has('title')) {
        $out['title'] = str_in($input, 'title', 200, true, 'Title');
        if (mb_strlen($out['title']) < 5) {
            throw new ApiError('Give the event a clear title (at least 5 characters).');
        }
    }
    if ($has('type')) {
        $out['type'] = one_of($input['type'] ?? '', EVENT_TYPES, 'event type');
    }
    if ($has('summary')) {
        $out['summary'] = str_in($input, 'summary', 500, true, 'Summary');
        if (mb_strlen($out['summary']) < 10) {
            throw new ApiError('Add a one-line summary (at least 10 characters).');
        }
    }
    if ($has('description')) {
        $out['description'] = str_in($input, 'description', 10000, true, 'Description');
        if (mb_strlen($out['description']) < 30) {
            throw new ApiError('Describe the event in at least 30 characters.');
        }
    }
    if ($has('image')) {
        $img = str_in($input, 'image', 500, false, 'Image');
        if ($img !== '' && !is_url($img)) {
            throw new ApiError('The image must be a link starting with https://');
        }
        $out['image'] = $img;
    }
    if ($has('location')) {
        $out['location'] = str_in($input, 'location', 200, true, 'Venue');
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
        foreach (arr_in($input, 'schedule') as $item) {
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

function check_event_times(array $e): void
{
    if (ts($e['end_at']) <= ts($e['start_at'])) {
        throw new ApiError('End time must be after the start time.');
    }
    if (ts($e['registration_deadline']) > ts($e['start_at'])) {
        throw new ApiError('Registration must close before the event starts.');
    }
}

// ------------------------------------------------------------------ students

function action_registerEvent(array $in)
{
    $u = require_student('Only students register for events. Club managers manage their club’s events from the dashboard.');
    return tx(function () use ($u, $in) {
        $e = event_or_fail(str_in($in, 'eventId', 40), true); // row lock: no over-booking
        if ($e['approval'] !== 'approved') {
            throw new ApiError('This event isn’t published yet.');
        }
        if ($e['status'] === 'cancelled') {
            throw new ApiError('This event has been cancelled.');
        }
        if (q_val('SELECT 1 FROM event_registrations WHERE event_id = ? AND user_id = ?', [$e['id'], $u['id']])) {
            throw new ApiError('You’re already registered for this event.');
        }
        if (ts($e['registration_deadline']) < time()) {
            throw new ApiError('Registration for this event has closed.');
        }
        if (registration_count($e['id']) >= (int) $e['capacity']) {
            throw new ApiError('This event is full. Join the waiting list to get the next free spot.');
        }
        q('INSERT INTO event_registrations (event_id, user_id) VALUES (?, ?)', [$e['id'], $u['id']]);
        q('DELETE FROM event_waitlist WHERE event_id = ? AND user_id = ?', [$e['id'], $u['id']]);
        notify([$u['id']], 'event', "You’re registered: {$e['title']}", 'We’ll remind you the day before. Find it under My Events.', "/events/{$e['id']}");
        log_activity("{$u['name']} registered for {$e['title']}");
        return null;
    });
}

/** SR-09: join the waiting list of a full event. Returns the position. */
function action_joinWaitlist(array $in)
{
    $u = require_student('Only students can join a waiting list.');
    return tx(function () use ($u, $in) {
        $e = event_or_fail(str_in($in, 'eventId', 40), true);
        if ($e['status'] === 'cancelled' || $e['approval'] !== 'approved') {
            throw new ApiError('This event isn’t available.');
        }
        if (q_val('SELECT 1 FROM event_registrations WHERE event_id = ? AND user_id = ?', [$e['id'], $u['id']])) {
            throw new ApiError('You’re already registered.');
        }
        if (q_val('SELECT 1 FROM event_waitlist WHERE event_id = ? AND user_id = ?', [$e['id'], $u['id']])) {
            throw new ApiError('You’re already on the waiting list.');
        }
        if (registration_count($e['id']) < (int) $e['capacity']) {
            throw new ApiError('There are still free spots. Register instead.');
        }
        q('INSERT INTO event_waitlist (event_id, user_id) VALUES (?, ?)', [$e['id'], $u['id']]);
        $pos = (int) q_val('SELECT COUNT(*) FROM event_waitlist WHERE event_id = ?', [$e['id']]);
        notify([$u['id']], 'event', "You’re on the waiting list: {$e['title']}", "You’re number $pos. If someone cancels, you get their spot automatically.", "/events/{$e['id']}");
        return $pos;
    });
}

function action_leaveWaitlist(array $in)
{
    $u = require_user();
    q('DELETE FROM event_waitlist WHERE event_id = ? AND user_id = ?', [str_in($in, 'eventId', 40), $u['id']]);
    return null;
}

function action_cancelRegistration(array $in)
{
    $u = require_user();
    return tx(function () use ($u, $in) {
        $e = event_or_fail(str_in($in, 'eventId', 40), true);
        if (!$e['allow_cancel']) {
            throw new ApiError('The organizer doesn’t allow cancellations for this event. Contact the club directly.');
        }
        if (ts($e['start_at']) < time()) {
            throw new ApiError('This event has already started.');
        }
        q('DELETE FROM event_registrations WHERE event_id = ? AND user_id = ?', [$e['id'], $u['id']]);
        q('DELETE FROM event_confirmations WHERE event_id = ? AND user_id = ?', [$e['id'], $u['id']]);
        if ($e['status'] !== 'cancelled') {
            promote_waitlist($e);
        }
        return null;
    });
}

/** UR-05: a registered student confirms (or un-confirms) they will attend. */
function action_confirmAttendance(array $in)
{
    $u = require_student('Only students confirm attendance.');
    $e = event_or_fail(str_in($in, 'eventId', 40));
    if (!q_val('SELECT 1 FROM event_registrations WHERE event_id = ? AND user_id = ?', [$e['id'], $u['id']])) {
        throw new ApiError('Register for the event first.');
    }
    if (q_val('SELECT 1 FROM event_confirmations WHERE event_id = ? AND user_id = ?', [$e['id'], $u['id']])) {
        q('DELETE FROM event_confirmations WHERE event_id = ? AND user_id = ?', [$e['id'], $u['id']]);
    } else {
        q('INSERT INTO event_confirmations (event_id, user_id) VALUES (?, ?)', [$e['id'], $u['id']]);
    }
    return null;
}

// ------------------------------------------------------------------ club managers

/** UR-10 / SR-06: events are published as soon as the club manager saves them. */
function action_createEvent(array $in)
{
    $input = is_array($in['input'] ?? null) ? $in['input'] : [];
    $clubId = str_in($input, 'clubId', 40, true, 'Club');
    require_club_manager($clubId, 'You can only create events for your own club.');
    $club = club_or_fail($clubId);
    $e = clean_event_input($input, false);
    check_event_times($e);
    if (ts($e['start_at']) < time()) {
        throw new ApiError('The event must be in the future.');
    }
    $id = uid('ev');
    tx(function () use ($id, $club, $e) {
        q('INSERT INTO events (id, club_id, title, type, summary, description, image, start_at, end_at, location, capacity, registration_deadline, schedule, allow_cancel, approval, status, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,\'approved\',\'active\',?)', [
            $id, $club['id'], $e['title'], $e['type'], $e['summary'], $e['description'], $e['image'], $e['start_at'], $e['end_at'],
            $e['location'], $e['capacity'], $e['registration_deadline'], $e['schedule'], $e['allow_cancel'], now_db(),
        ]);
        $members = array_column(q_all('SELECT user_id FROM memberships WHERE club_id = ?', [$club['id']]), 'user_id');
        notify($members, 'event', "New event from {$club['name']}", $e['title'], "/events/$id");
        log_activity("{$club['name']} published “{$e['title']}”");
    });
    return $id;
}

/** SR-21: registered and waiting students are told when key details change. */
function action_updateEvent(array $in)
{
    return tx(function () use ($in) {
        $ev = event_or_fail(str_in($in, 'id', 40), true);
        require_club_manager($ev['club_id'], 'You can only edit your own club’s events.');
        if ($ev['status'] === 'cancelled') {
            throw new ApiError('This event was cancelled and can’t be edited.');
        }
        $patch = clean_event_input(is_array($in['patch'] ?? null) ? $in['patch'] : [], true);
        if (!$patch) {
            return null;
        }
        $regs = registration_count($ev['id']);
        if (isset($patch['capacity']) && $patch['capacity'] < $regs) {
            throw new ApiError("Capacity can’t be lower than the $regs students already registered.");
        }
        $merged = array_merge($ev, $patch);
        check_event_times($merged);
        $keyChange = false;
        foreach (['title', 'start_at', 'end_at', 'location'] as $k) {
            if (isset($patch[$k]) && ts2($patch[$k], $k) !== ts2($ev[$k], $k)) {
                $keyChange = true;
            }
        }
        $sets = implode(', ', array_map(fn($c) => "$c = ?", array_keys($patch)));
        q("UPDATE events SET $sets WHERE id = ?", [...array_values($patch), $ev['id']]);
        $people = array_merge(event_user_ids('event_registrations', $ev['id']), event_user_ids('event_waitlist', $ev['id']));
        promote_waitlist($merged);
        if ($keyChange) {
            notify($people, 'event', "Event updated: {$merged['title']}", 'The date, time, place or title changed. Check the latest details.', "/events/{$ev['id']}");
        }
        return null;
    });
}

/** Compare values of a column; dates are compared as instants. */
function ts2(string $v, string $col)
{
    return str_ends_with($col, '_at') ? ts($v) : $v;
}

/** UR-10: cancel an event; everyone registered or waiting is notified (SR-21). */
function action_cancelEvent(array $in)
{
    $ev = event_or_fail(str_in($in, 'id', 40));
    require_club_manager($ev['club_id'], 'You can only cancel your own club’s events.');
    if ($ev['status'] === 'cancelled') {
        return null;
    }
    $club = club_or_fail($ev['club_id']);
    tx(function () use ($ev, $club) {
        q("UPDATE events SET status = 'cancelled' WHERE id = ?", [$ev['id']]);
        $people = array_merge(event_user_ids('event_registrations', $ev['id']), event_user_ids('event_waitlist', $ev['id']));
        notify($people, 'event', "Event cancelled: {$ev['title']}", "{$club['name']} cancelled this event.", "/events/{$ev['id']}");
        log_activity("{$club['name']} cancelled “{$ev['title']}”");
    });
    return null;
}

function action_setEventApproval(array $in)
{
    require_platform_admin();
    $ev = event_or_fail(str_in($in, 'id', 40));
    q('UPDATE events SET approval = ? WHERE id = ?', [one_of($in['approval'] ?? '', ['approved', 'pending', 'rejected'], 'approval'), $ev['id']]);
    return null;
}

/** Check-in: the club marks who actually came. */
function action_toggleAttendance(array $in)
{
    $ev = event_or_fail(str_in($in, 'eventId', 40));
    require_club_manager($ev['club_id'], 'You can only take attendance for your own club’s events.');
    $studentId = str_in($in, 'studentId', 40);
    if (!q_val('SELECT 1 FROM event_registrations WHERE event_id = ? AND user_id = ?', [$ev['id'], $studentId])) {
        throw new ApiError('This student isn’t registered for the event.');
    }
    if (q_val('SELECT 1 FROM event_attendance WHERE event_id = ? AND user_id = ?', [$ev['id'], $studentId])) {
        q('DELETE FROM event_attendance WHERE event_id = ? AND user_id = ?', [$ev['id'], $studentId]);
    } else {
        q('INSERT INTO event_attendance (event_id, user_id) VALUES (?, ?)', [$ev['id'], $studentId]);
    }
    return null;
}
