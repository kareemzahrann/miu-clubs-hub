<?php
/**
 * Controller for the Interviews module (SR-15, SR-16).
 *
 * Interview times, invitations, booking (never twice: NFR-16) and results.
 */
declare(strict_types=1);

final class InterviewController
{
    /** SR-15: the student books one free time. A time can never be booked twice. */
    public function bookSlot(array $in)
    {
        $u = Auth::requireUser();
        $a = ApplicationRepository::findOrFail(Validator::string($in, 'appId', 40));
        if ($a['user_id'] !== $u['id'] || $a['status'] !== 'interview_scheduled' || $a['invited_at'] === null) {
            throw new ApiError('You can book a time once the club invites you.');
        }
        $slotId = Validator::string($in, 'slotId', 40);
        return tx(function () use ($a, $u, $slotId) {
            // Lock the slot row so two students can't book it at the same moment.
            $s = q_one('SELECT * FROM interview_slots WHERE id = ? FOR UPDATE', [$slotId]);
            if (!$s || $s['club_id'] !== $a['club_id']) {
                throw new ApiError('That time isn’t available.');
            }
            if ($s['booked_by'] !== null && $s['booked_by'] !== $a['id']) {
                throw new ApiError('Someone just booked that time. Please pick another one.');
            }
            if (local_ts($s['date'], $s['start_time']) < time()) {
                throw new ApiError('That time has already passed.');
            }
            $club = ClubRepository::findOrFail($a['club_id']);
            q('UPDATE interview_slots SET booked_by = NULL WHERE booked_by = ?', [$a['id']]);
            q('UPDATE interview_slots SET booked_by = ? WHERE id = ?', [$a['id'], $s['id']]);
            $interview = array_filter([
                'date' => $s['date'],
                'startTime' => $s['start_time'],
                'mode' => $s['mode'],
                'location' => $s['location'],
                'meetingLink' => $s['meeting_link'],
                'instructions' => $s['instructions'],
                'contactPerson' => $s['contact_person'],
                'contactEmail' => $s['contact_email'],
            ], fn($v) => $v !== null);
            q('UPDATE applications SET slot_id = ?, interview = ?, updated_at = ? WHERE id = ?', [$s['id'], jenc($interview), now_db(), $a['id']]);
            Notifier::notify(ClubRepository::managersOf($club['id']), 'interview', "{$a['name']} booked an interview", "{$s['date']} at {$s['start_time']} · {$a['department']}", '/club-admin?tab=interviews');
            Notifier::notify([$u['id']], 'interview', "Interview booked with {$club['name']}", "{$s['date']} at {$s['start_time']} · " . ($s['mode'] === 'online' ? 'Online' : $s['location']), '/applications');
            ActivityLog::record("{$a['name']} booked a {$club['short_name']} interview time");
            return null;
        });
    }

    /** SR-15: club creates interview times. Times never overlap an existing slot of the same club. */
    public function createSlots(array $in)
    {
        $input = is_array($in['input'] ?? null) ? $in['input'] : [];
        $clubId = Validator::string($input, 'clubId', 40, true, 'Club');
        Auth::requireClubManager($clubId, 'You can only create interview times for your own club.');
        $date = Validator::string($input, 'date', 10, true, 'Date');
        $start = Validator::string($input, 'startTime', 5, true, 'Start time');
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) || !preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $start)) {
            throw new ApiError('Choose a valid date and start time.');
        }
        $duration = (int) ($input['durationMin'] ?? 0);
        $gap = (int) ($input['gapMin'] ?? 0);
        $count = (int) ($input['count'] ?? 0);
        if ($duration < 5 || $duration > 240) {
            throw new ApiError('Each interview must last between 5 and 240 minutes.');
        }
        if ($gap < 0 || $gap > 120 || $count < 1 || $count > 30) {
            throw new ApiError('Create between 1 and 30 times, with a break of up to 120 minutes.');
        }
        if (local_ts($date, $start) < time()) {
            throw new ApiError('Interview times must be in the future.');
        }
        $mode = Validator::oneOf($input['mode'] ?? '', ['in_person', 'online'], 'interview mode');
        $location = Validator::string($input, 'location', 200, true, 'Location');
        $link = Validator::string($input, 'meetingLink', 500, false, 'Meeting link');
        if ($link !== '' && !Validator::isUrl($link)) {
            throw new ApiError('The meeting link must start with https://');
        }
        $contact = Validator::string($input, 'contactPerson', 150, true, 'Contact person');
        $contactEmail = Validator::string($input, 'contactEmail', 190, true, 'Contact e-mail');
        if (!filter_var($contactEmail, FILTER_VALIDATE_EMAIL)) {
            throw new ApiError('Enter a valid contact e-mail.');
        }
        $instructions = Validator::string($input, 'instructions', 2000, false, 'Instructions');

        [$h, $m] = array_map('intval', explode(':', $start));
        $existing = array_flip(array_column(q_all('SELECT start_time FROM interview_slots WHERE club_id = ? AND date = ?', [$clubId, $date]), 'start_time'));
        $made = 0;
        tx(function () use (&$made, $count, $h, $m, $duration, $gap, $existing, $clubId, $date, $mode, $location, $link, $contact, $contactEmail, $instructions) {
            $st = Database::connection()->prepare('INSERT INTO interview_slots (id, club_id, date, start_time, duration_min, mode, location, meeting_link, contact_person, contact_email, instructions) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
            for ($i = 0; $i < $count; $i++) {
                $mins = $h * 60 + $m + $i * ($duration + $gap);
                if ($mins >= 24 * 60) {
                    break;
                }
                $t = sprintf('%02d:%02d', intdiv($mins, 60), $mins % 60);
                if (isset($existing[$t])) {
                    continue;
                }
                $st->execute([uid('slot'), $clubId, $date, $t, $duration, $mode, $location, $link === '' ? null : $link, $contact, $contactEmail, $instructions]);
                $made++;
            }
        });
        if (!$made) {
            throw new ApiError('Those times already exist.');
        }
        return $made;
    }

    public function deleteSlot(array $in)
    {
        $s = q_one('SELECT * FROM interview_slots WHERE id = ?', [Validator::string($in, 'slotId', 40)]);
        if (!$s) {
            throw new ApiError('That time was not found.', 404);
        }
        Auth::requireClubManager($s['club_id'], 'You can only remove your own club’s times.');
        if ($s['booked_by'] !== null) {
            throw new ApiError('This time is already booked by a student.');
        }
        q('DELETE FROM interview_slots WHERE id = ?', [$s['id']]);
        return null;
    }

    /** SR-15: invite an applicant; they then book one free time themselves. */
    public function inviteToInterview(array $in)
    {
        $a = ApplicationRepository::findOrFail(Validator::string($in, 'id', 40));
        Auth::requireClubManager($a['club_id'], 'You can only invite applicants to your own club.');
        if (in_array($a['status'], ['accepted', 'rejected'], true)) {
            throw new ApiError('This application already has a final decision.');
        }
        $free = 0;
        foreach (q_all('SELECT date, start_time FROM interview_slots WHERE club_id = ? AND booked_by IS NULL', [$a['club_id']]) as $s) {
            if (local_ts($s['date'], $s['start_time']) > time()) {
                $free++;
            }
        }
        if (!$free) {
            throw new ApiError('Create some free interview times first (Interviews tab).');
        }
        $club = ClubRepository::findOrFail($a['club_id']);
        tx(function () use ($a, $club) {
            $now = now_db();
            q("UPDATE applications SET status = 'interview_scheduled', invited_at = ?, updated_at = ? WHERE id = ?", [$now, $now, $a['id']]);
            ApplicationWorkflow::addHistory($a['id'], 'interview_scheduled', $now);
            Notifier::notify([$a['user_id']], 'interview', "{$club['name']} invited you to an interview", "Choose a free interview time for your {$a['department']} application.", '/applications');
            ActivityLog::record("{$club['name']} invited {$a['name']} to an interview");
        });
        return null;
    }

    /** SR-16: after the interview, record a score and the final decision. */
    public function recordInterviewResult(array $in)
    {
        $a = ApplicationRepository::findOrFail(Validator::string($in, 'id', 40));
        Auth::requireClubManager($a['club_id'], 'You can only record results for your own club.');
        $score = $in['score'] ?? null;
        if (!is_numeric($score) || $score < 0 || $score > 10) {
            throw new ApiError('Score must be between 0 and 10.');
        }
        $decision = Validator::oneOf($in['decision'] ?? '', ['accepted', 'rejected'], 'decision');
        $note = Validator::string($in, 'note', 2000, false, 'Note');
        $club = ClubRepository::findOrFail($a['club_id']);
        $body = $decision === 'accepted'
            ? "Congratulations! You’re now a member of {$club['name']}."
            : "{$club['name']} reviewed your interview. Unfortunately it wasn’t successful this time.";
        tx(fn() => ApplicationWorkflow::finalise($a, $club, $decision, ['interview_score' => round((float) $score, 1), 'decision_note' => $note === '' ? null : $note], $body));
        return null;
    }
}
