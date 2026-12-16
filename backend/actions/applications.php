<?php
/**
 * Recruitment: drafts (SR-13), applications (SR-11, SR-12, SR-14),
 * interview slots and booking (SR-15) and interview results (SR-16).
 */
declare(strict_types=1);

const STATUS_LABEL = [
    'submitted' => 'Submitted',
    'under_review' => 'Under Review',
    'shortlisted' => 'Shortlisted',
    'interview_scheduled' => 'Interview',
    'accepted' => 'Accepted',
    'rejected' => 'Rejected',
];

function application_or_fail(string $id): array
{
    $a = q_one('SELECT * FROM applications WHERE id = ?', [$id]);
    if (!$a) {
        throw new ApiError('Application not found.', 404);
    }
    return $a;
}

/** Null when the club is accepting applications right now, otherwise the reason it isn't. */
function recruitment_closed_reason(array $club): ?string
{
    $r = jdec_arr($club['recruitment']);
    if ($club['approval'] !== 'approved' || ($r['status'] ?? '') !== 'open') {
        return 'Recruitment for this club isn’t open right now.';
    }
    if (!empty($r['startDate']) && ts($r['startDate']) > time()) {
        return 'This recruitment period hasn’t started yet.';
    }
    if (!empty($r['deadline']) && ts($r['deadline']) < time()) {
        return 'The recruitment period has ended, so new applications aren’t accepted.';
    }
    return null;
}

/**
 * Cleans form answers against the club's form fields (SR-12).
 * Text/number/date/choice answers are strings; file answers are {name, size, type}.
 */
function clean_answers(array $answers, array $form, bool $requireAll): array
{
    $byId = [];
    foreach ($form as $f) {
        $byId[$f['id']] = $f;
    }
    $out = [];
    foreach ($answers as $id => $v) {
        if (!isset($byId[$id])) {
            continue;
        }
        $f = $byId[$id];
        if ($f['type'] === 'file') {
            // Must be a file this student uploaded (uploadAttachment); its details come from the database.
            $aid = is_array($v) ? (string) ($v['id'] ?? '') : '';
            $att = preg_match('/^[a-f0-9]{24}$/', $aid) ? q_one('SELECT * FROM attachments WHERE id = ? AND user_id = ?', [$aid, current_user()['id'] ?? '']) : null;
            if (!$att) {
                throw new ApiError("“{$f['label']}”: upload the file again.");
            }
            $out[$id] = ['id' => $att['id'], 'name' => $att['name'], 'size' => (int) $att['size'], 'type' => $att['mime']];
            continue;
        }
        if (!is_scalar($v)) {
            continue;
        }
        $v = trim((string) $v);
        if ($v === '') {
            continue;
        }
        if (mb_strlen($v) > 3000) {
            throw new ApiError("“{$f['label']}” can be up to 3000 characters.");
        }
        if ($f['type'] === 'number' && !is_numeric($v)) {
            throw new ApiError("“{$f['label']}” must be a number.");
        }
        if ($f['type'] === 'date' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $v)) {
            throw new ApiError("“{$f['label']}” must be a date.");
        }
        if ($f['type'] === 'choice' && !in_array($v, $f['options'] ?? [], true)) {
            throw new ApiError("Choose one of the options for “{$f['label']}”.");
        }
        $out[$id] = $v;
    }
    if ($requireAll) {
        foreach ($form as $f) {
            if (!empty($f['required']) && !isset($out[$f['id']])) {
                throw new ApiError("Please answer “{$f['label']}”.");
            }
        }
    }
    return $out;
}

function add_history(string $appId, string $status, string $at): void
{
    q('INSERT INTO application_history (application_id, status, at) VALUES (?,?,?)', [$appId, $status, $at]);
}

// ------------------------------------------------------------------ student side

/** SR-13: save the form and finish it later. */
function action_saveDraft(array $in)
{
    $u = require_user();
    $club = club_or_fail(str_in($in, 'clubId', 40));
    $department = str_in($in, 'department', 120, false, 'Department');
    $form = jdec_arr($club['recruitment'])['form'] ?? [];
    $answers = clean_answers(is_array($in['answers'] ?? null) ? $in['answers'] : [], $form, false);
    q('REPLACE INTO application_drafts (user_id, club_id, department, answers, updated_at) VALUES (?,?,?,?,?)', [$u['id'], $club['id'], $department, jenc_obj($answers), now_db()]);
    return null;
}

function action_deleteDraft(array $in)
{
    $u = require_user();
    q('DELETE FROM application_drafts WHERE user_id = ? AND club_id = ?', [$u['id'], str_in($in, 'clubId', 40)]);
    return null;
}

function action_submitApplication(array $in)
{
    $u = require_user('Log in to apply.');
    if ($u['role'] !== 'student') {
        throw new ApiError('Only student accounts can apply to clubs.');
    }
    $input = is_array($in['input'] ?? null) ? $in['input'] : [];
    $club = club_or_fail(str_in($input, 'clubId', 40, true, 'Club'));
    if ($reason = recruitment_closed_reason($club)) {
        throw new ApiError($reason);
    }
    if (q_val("SELECT 1 FROM applications WHERE user_id = ? AND club_id = ? AND status <> 'rejected'", [$u['id'], $club['id']])) {
        throw new ApiError('You already have an application with this club. Track it on My Applications.');
    }
    if (q_val('SELECT 1 FROM memberships WHERE user_id = ? AND club_id = ?', [$u['id'], $club['id']])) {
        throw new ApiError('You’re already a member of this club.');
    }
    $rec = jdec_arr($club['recruitment']);
    $department = str_in($input, 'department', 120, true, 'Department');
    if (!empty($rec['departments']) && !in_array($department, $rec['departments'], true)) {
        throw new ApiError('Choose one of the club’s departments.');
    }
    $answers = clean_answers(is_array($input['answers'] ?? null) ? $input['answers'] : [], $rec['form'] ?? [], true);

    $name = str_in($input, 'name', 120, true, 'Name');
    // The student ID comes from the account (it is part of the student's e-mail), not from the form.
    $studentId = $u['student_id'] !== '' ? $u['student_id'] : str_in($input, 'studentId', 40, true, 'Student ID');
    $faculty = str_in($input, 'faculty', 120, true, 'Faculty');
    $year = str_in($input, 'year', 60, true, 'Academic year');
    $id = uid('a');
    $now = now_db();

    tx(function () use ($id, $club, $u, $name, $studentId, $faculty, $year, $department, $answers, $now) {
        // A student may re-apply after a rejection: the old application is replaced.
        q('DELETE FROM applications WHERE user_id = ? AND club_id = ?', [$u['id'], $club['id']]);
        q('INSERT INTO applications (id, club_id, user_id, name, email, student_id, faculty, year, department, motivation, experience, availability, status, submitted_at, updated_at, answers)
           VALUES (?,?,?,?,?,?,?,?,?,\'\',\'\',\'[]\',\'submitted\',?,?,?)', [
            $id, $club['id'], $u['id'], $name, $u['email'], $studentId, $faculty, $year, $department, $now, $now, jenc_obj($answers),
        ]);
        add_history($id, 'submitted', $now);
        q('DELETE FROM application_drafts WHERE user_id = ? AND club_id = ?', [$u['id'], $club['id']]);
        notify(managers_of($club['id']), 'application', "New application to {$club['short_name']}", "$name applied for $department.", '/club-admin?tab=applications');
        notify([$u['id']], 'application', "Application sent to {$club['name']}", 'Your application status is Submitted. We’ll notify you whenever it changes.', '/applications');
        log_activity("$name applied to {$club['name']}");
    });
    return $id;
}

function action_withdrawApplication(array $in)
{
    $u = require_user();
    $a = application_or_fail(str_in($in, 'id', 40));
    if ($a['user_id'] !== $u['id']) {
        throw new ApiError('You can only withdraw your own applications.', 403);
    }
    if ($a['status'] === 'accepted') {
        throw new ApiError('This application was already accepted.');
    }
    q('DELETE FROM applications WHERE id = ?', [$a['id']]); // its slot booking is released by the foreign key
    return null;
}

/** SR-15: the student books one free time. A time can never be booked twice. */
function action_bookSlot(array $in)
{
    $u = require_user();
    $a = application_or_fail(str_in($in, 'appId', 40));
    if ($a['user_id'] !== $u['id'] || $a['status'] !== 'interview_scheduled' || $a['invited_at'] === null) {
        throw new ApiError('You can book a time once the club invites you.');
    }
    $slotId = str_in($in, 'slotId', 40);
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
        $club = club_or_fail($a['club_id']);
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
        notify(managers_of($club['id']), 'interview', "{$a['name']} booked an interview", "{$s['date']} at {$s['start_time']} · {$a['department']}", '/club-admin?tab=interviews');
        notify([$u['id']], 'interview', "Interview booked with {$club['name']}", "{$s['date']} at {$s['start_time']} · " . ($s['mode'] === 'online' ? 'Online' : $s['location']), '/applications');
        log_activity("{$a['name']} booked a {$club['short_name']} interview time");
        return null;
    });
}

// ------------------------------------------------------------------ club side

/** Moves an application to a final or intermediate status, adding a member on acceptance. */
function finalise_application(array $a, array $club, string $status, array $extra, string $body): void
{
    $now = now_db();
    $sets = ['status = ?', 'updated_at = ?'];
    $params = [$status, $now];
    foreach ($extra as $col => $val) {
        $sets[] = "$col = ?";
        $params[] = $val;
    }
    $params[] = $a['id'];
    q('UPDATE applications SET ' . implode(', ', $sets) . ' WHERE id = ?', $params);
    add_history($a['id'], $status, $now);
    if ($status === 'accepted' && !q_val('SELECT 1 FROM memberships WHERE user_id = ? AND club_id = ?', [$a['user_id'], $a['club_id']])) {
        q('INSERT INTO memberships (user_id, club_id, joined_at, department) VALUES (?,?,?,?)', [$a['user_id'], $a['club_id'], $now, $a['department']]);
        q('UPDATE clubs SET member_count = member_count + 1 WHERE id = ?', [$a['club_id']]);
    }
    notify([$a['user_id']], 'application', "{$club['name']} updated your application", $body, '/applications');
    log_activity("{$club['name']} moved {$a['name']} to " . STATUS_LABEL[$status]);
}

/** SR-14 status changes: Under review / Shortlisted / Accepted / Rejected. */
function action_updateApplicationStatus(array $in)
{
    $a = application_or_fail(str_in($in, 'id', 40));
    require_club_manager($a['club_id'], 'You can only review applications for your own club.');
    $status = one_of($in['status'] ?? '', array_keys(STATUS_LABEL), 'status');
    if ($status === 'interview_scheduled') {
        throw new ApiError('Use “Invite to interview” so the student can book a time.');
    }
    if ($status === $a['status']) {
        return null;
    }
    $club = club_or_fail($a['club_id']);
    $body = match ($status) {
        'accepted' => "Congratulations! You’re now a member of {$club['name']}.",
        'rejected' => "{$club['name']} reviewed your application. Unfortunately it wasn’t accepted this time.",
        default => 'Your application status is now ' . STATUS_LABEL[$status] . '.',
    };
    tx(function () use ($a, $club, $status, $body) {
        finalise_application($a, $club, $status, [], $body);
        if ($status === 'rejected') {
            // Free a future interview time this applicant had booked.
            foreach (q_all('SELECT id, date, start_time FROM interview_slots WHERE booked_by = ?', [$a['id']]) as $s) {
                if (local_ts($s['date'], $s['start_time']) > time()) {
                    q('UPDATE interview_slots SET booked_by = NULL WHERE id = ?', [$s['id']]);
                }
            }
        }
    });
    return null;
}

/** SR-15: club creates interview times. Times never overlap an existing slot of the same club. */
function action_createSlots(array $in)
{
    $input = is_array($in['input'] ?? null) ? $in['input'] : [];
    $clubId = str_in($input, 'clubId', 40, true, 'Club');
    require_club_manager($clubId, 'You can only create interview times for your own club.');
    $date = str_in($input, 'date', 10, true, 'Date');
    $start = str_in($input, 'startTime', 5, true, 'Start time');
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
    $mode = one_of($input['mode'] ?? '', ['in_person', 'online'], 'interview mode');
    $location = str_in($input, 'location', 200, true, 'Location');
    $link = str_in($input, 'meetingLink', 500, false, 'Meeting link');
    if ($link !== '' && !is_url($link)) {
        throw new ApiError('The meeting link must start with https://');
    }
    $contact = str_in($input, 'contactPerson', 150, true, 'Contact person');
    $contactEmail = str_in($input, 'contactEmail', 190, true, 'Contact e-mail');
    if (!filter_var($contactEmail, FILTER_VALIDATE_EMAIL)) {
        throw new ApiError('Enter a valid contact e-mail.');
    }
    $instructions = str_in($input, 'instructions', 2000, false, 'Instructions');

    [$h, $m] = array_map('intval', explode(':', $start));
    $existing = array_flip(array_column(q_all('SELECT start_time FROM interview_slots WHERE club_id = ? AND date = ?', [$clubId, $date]), 'start_time'));
    $made = 0;
    tx(function () use (&$made, $count, $h, $m, $duration, $gap, $existing, $clubId, $date, $mode, $location, $link, $contact, $contactEmail, $instructions) {
        $st = db()->prepare('INSERT INTO interview_slots (id, club_id, date, start_time, duration_min, mode, location, meeting_link, contact_person, contact_email, instructions) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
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

function action_deleteSlot(array $in)
{
    $s = q_one('SELECT * FROM interview_slots WHERE id = ?', [str_in($in, 'slotId', 40)]);
    if (!$s) {
        throw new ApiError('That time was not found.', 404);
    }
    require_club_manager($s['club_id'], 'You can only remove your own club’s times.');
    if ($s['booked_by'] !== null) {
        throw new ApiError('This time is already booked by a student.');
    }
    q('DELETE FROM interview_slots WHERE id = ?', [$s['id']]);
    return null;
}

/** SR-15: invite an applicant; they then book one free time themselves. */
function action_inviteToInterview(array $in)
{
    $a = application_or_fail(str_in($in, 'id', 40));
    require_club_manager($a['club_id'], 'You can only invite applicants to your own club.');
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
    $club = club_or_fail($a['club_id']);
    tx(function () use ($a, $club) {
        $now = now_db();
        q("UPDATE applications SET status = 'interview_scheduled', invited_at = ?, updated_at = ? WHERE id = ?", [$now, $now, $a['id']]);
        add_history($a['id'], 'interview_scheduled', $now);
        notify([$a['user_id']], 'interview', "{$club['name']} invited you to an interview", "Choose a free interview time for your {$a['department']} application.", '/applications');
        log_activity("{$club['name']} invited {$a['name']} to an interview");
    });
    return null;
}

/** SR-16: after the interview, record a score and the final decision. */
function action_recordInterviewResult(array $in)
{
    $a = application_or_fail(str_in($in, 'id', 40));
    require_club_manager($a['club_id'], 'You can only record results for your own club.');
    $score = $in['score'] ?? null;
    if (!is_numeric($score) || $score < 0 || $score > 10) {
        throw new ApiError('Score must be between 0 and 10.');
    }
    $decision = one_of($in['decision'] ?? '', ['accepted', 'rejected'], 'decision');
    $note = str_in($in, 'note', 2000, false, 'Note');
    $club = club_or_fail($a['club_id']);
    $body = $decision === 'accepted'
        ? "Congratulations! You’re now a member of {$club['name']}."
        : "{$club['name']} reviewed your interview. Unfortunately it wasn’t successful this time.";
    tx(fn() => finalise_application($a, $club, $decision, ['interview_score' => round((float) $score, 1), 'decision_note' => $note === '' ? null : $note], $body));
    return null;
}
