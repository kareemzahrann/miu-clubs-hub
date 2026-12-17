<?php
/**
 * Controller for the Events module: registration, waiting list and attendance (SR-08 to SR-10, NFR-16).
 */
declare(strict_types=1);

final class EventRegistrationController
{
    // ------------------------------------------------------------------ students
    public function registerEvent(array $in)
    {
        $u = Auth::requireStudent('Only students register for events. Club managers manage their club’s events from the dashboard.');
        return tx(function () use ($u, $in) {
            $e = EventRepository::findOrFail(Validator::string($in, 'eventId', 40), true); // row lock: no over-booking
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
            if (EventRepository::registrationCount($e['id']) >= (int) $e['capacity']) {
                throw new ApiError('This event is full. Join the waiting list to get the next free spot.');
            }
            q('INSERT INTO event_registrations (event_id, user_id) VALUES (?, ?)', [$e['id'], $u['id']]);
            q('DELETE FROM event_waitlist WHERE event_id = ? AND user_id = ?', [$e['id'], $u['id']]);
            Notifier::notify([$u['id']], 'event', "You’re registered: {$e['title']}", 'We’ll remind you the day before. Find it under My Events.', "/events/{$e['id']}");
            ActivityLog::record("{$u['name']} registered for {$e['title']}");
            return null;
        });
    }

    /** SR-09: join the waiting list of a full event. Returns the position. */
    public function joinWaitlist(array $in)
    {
        $u = Auth::requireStudent('Only students can join a waiting list.');
        return tx(function () use ($u, $in) {
            $e = EventRepository::findOrFail(Validator::string($in, 'eventId', 40), true);
            if ($e['status'] === 'cancelled' || $e['approval'] !== 'approved') {
                throw new ApiError('This event isn’t available.');
            }
            if (q_val('SELECT 1 FROM event_registrations WHERE event_id = ? AND user_id = ?', [$e['id'], $u['id']])) {
                throw new ApiError('You’re already registered.');
            }
            if (q_val('SELECT 1 FROM event_waitlist WHERE event_id = ? AND user_id = ?', [$e['id'], $u['id']])) {
                throw new ApiError('You’re already on the waiting list.');
            }
            if (EventRepository::registrationCount($e['id']) < (int) $e['capacity']) {
                throw new ApiError('There are still free spots. Register instead.');
            }
            q('INSERT INTO event_waitlist (event_id, user_id) VALUES (?, ?)', [$e['id'], $u['id']]);
            $pos = (int) q_val('SELECT COUNT(*) FROM event_waitlist WHERE event_id = ?', [$e['id']]);
            Notifier::notify([$u['id']], 'event', "You’re on the waiting list: {$e['title']}", "You’re number $pos. If someone cancels, you get their spot automatically.", "/events/{$e['id']}");
            return $pos;
        });
    }

    public function leaveWaitlist(array $in)
    {
        $u = Auth::requireUser();
        q('DELETE FROM event_waitlist WHERE event_id = ? AND user_id = ?', [Validator::string($in, 'eventId', 40), $u['id']]);
        return null;
    }

    public function cancelRegistration(array $in)
    {
        $u = Auth::requireUser();
        return tx(function () use ($u, $in) {
            $e = EventRepository::findOrFail(Validator::string($in, 'eventId', 40), true);
            if (!$e['allow_cancel']) {
                throw new ApiError('The organizer doesn’t allow cancellations for this event. Contact the club directly.');
            }
            if (ts($e['start_at']) < time()) {
                throw new ApiError('This event has already started.');
            }
            q('DELETE FROM event_registrations WHERE event_id = ? AND user_id = ?', [$e['id'], $u['id']]);
            q('DELETE FROM event_confirmations WHERE event_id = ? AND user_id = ?', [$e['id'], $u['id']]);
            if ($e['status'] !== 'cancelled') {
                EventRepository::promoteWaitlist($e);
            }
            return null;
        });
    }

    /** UR-05: a registered student confirms (or un-confirms) they will attend. */
    public function confirmAttendance(array $in)
    {
        $u = Auth::requireStudent('Only students confirm attendance.');
        $e = EventRepository::findOrFail(Validator::string($in, 'eventId', 40));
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

    /** Check-in: the club marks who actually came. */
    public function toggleAttendance(array $in)
    {
        $ev = EventRepository::findOrFail(Validator::string($in, 'eventId', 40));
        Auth::requireClubManager($ev['club_id'], 'You can only take attendance for your own club’s events.');
        $studentId = Validator::string($in, 'studentId', 40);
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
}
