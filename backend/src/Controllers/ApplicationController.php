<?php
/**
 * Controller for the Application forms and Recruitments modules (SR-11 to SR-14).
 *
 * Drafts, submitting, withdrawing and the club's review of an application.
 */
declare(strict_types=1);

final class ApplicationController
{
    /**
     * Cleans form answers against the club's form fields (SR-12).
     * Text/number/date/choice answers are strings; file answers are {name, size, type}.
     */
    private static function cleanAnswers(array $answers, array $form, bool $requireAll): array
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
                $att = preg_match('/^[a-f0-9]{24}$/', $aid) ? q_one('SELECT * FROM attachments WHERE id = ? AND user_id = ?', [$aid, Auth::user()['id'] ?? '']) : null;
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

    /** SR-13: save the form and finish it later. */
    public function saveDraft(array $in)
    {
        $u = Auth::requireUser();
        $club = ClubRepository::findOrFail(Validator::string($in, 'clubId', 40));
        $department = Validator::string($in, 'department', 120, false, 'Department');
        $form = jdec_arr($club['recruitment'])['form'] ?? [];
        $answers = self::cleanAnswers(is_array($in['answers'] ?? null) ? $in['answers'] : [], $form, false);
        q('REPLACE INTO application_drafts (user_id, club_id, department, answers, updated_at) VALUES (?,?,?,?,?)', [$u['id'], $club['id'], $department, jenc_obj($answers), now_db()]);
        return null;
    }

    public function deleteDraft(array $in)
    {
        $u = Auth::requireUser();
        q('DELETE FROM application_drafts WHERE user_id = ? AND club_id = ?', [$u['id'], Validator::string($in, 'clubId', 40)]);
        return null;
    }

    public function submitApplication(array $in)
    {
        $u = Auth::requireUser('Log in to apply.');
        if ($u['role'] !== 'student') {
            throw new ApiError('Only student accounts can apply to clubs.');
        }
        $input = is_array($in['input'] ?? null) ? $in['input'] : [];
        $club = ClubRepository::findOrFail(Validator::string($input, 'clubId', 40, true, 'Club'));
        if ($reason = ApplicationWorkflow::closedReason($club)) {
            throw new ApiError($reason);
        }
        if (q_val("SELECT 1 FROM applications WHERE user_id = ? AND club_id = ? AND status <> 'rejected'", [$u['id'], $club['id']])) {
            throw new ApiError('You already have an application with this club. Track it on My Applications.');
        }
        if (q_val('SELECT 1 FROM memberships WHERE user_id = ? AND club_id = ?', [$u['id'], $club['id']])) {
            throw new ApiError('You’re already a member of this club.');
        }
        $rec = jdec_arr($club['recruitment']);
        $department = Validator::string($input, 'department', 120, true, 'Department');
        if (!empty($rec['departments']) && !in_array($department, $rec['departments'], true)) {
            throw new ApiError('Choose one of the club’s departments.');
        }
        $answers = self::cleanAnswers(is_array($input['answers'] ?? null) ? $input['answers'] : [], $rec['form'] ?? [], true);

        $name = Validator::string($input, 'name', 120, true, 'Name');
        // The student ID comes from the account (it is part of the student's e-mail), not from the form.
        $studentId = $u['student_id'] !== '' ? $u['student_id'] : Validator::string($input, 'studentId', 40, true, 'Student ID');
        $faculty = Validator::string($input, 'faculty', 120, true, 'Faculty');
        $year = Validator::string($input, 'year', 60, true, 'Academic year');
        $id = uid('a');
        $now = now_db();

        tx(function () use ($id, $club, $u, $name, $studentId, $faculty, $year, $department, $answers, $now) {
            // A student may re-apply after a rejection: the old application is replaced.
            q('DELETE FROM applications WHERE user_id = ? AND club_id = ?', [$u['id'], $club['id']]);
            q('INSERT INTO applications (id, club_id, user_id, name, email, student_id, faculty, year, department, motivation, experience, availability, status, submitted_at, updated_at, answers)
               VALUES (?,?,?,?,?,?,?,?,?,\'\',\'\',\'[]\',\'submitted\',?,?,?)', [
                $id, $club['id'], $u['id'], $name, $u['email'], $studentId, $faculty, $year, $department, $now, $now, jenc_obj($answers),
            ]);
            ApplicationWorkflow::addHistory($id, 'submitted', $now);
            q('DELETE FROM application_drafts WHERE user_id = ? AND club_id = ?', [$u['id'], $club['id']]);
            Notifier::notify(ClubRepository::managersOf($club['id']), 'application', "New application to {$club['short_name']}", "$name applied for $department.", '/club-admin?tab=applications');
            Notifier::notify([$u['id']], 'application', "Application sent to {$club['name']}", 'Your application status is Submitted. We’ll notify you whenever it changes.', '/applications');
            ActivityLog::record("$name applied to {$club['name']}");
        });
        return $id;
    }

    public function withdrawApplication(array $in)
    {
        $u = Auth::requireUser();
        $a = ApplicationRepository::findOrFail(Validator::string($in, 'id', 40));
        if ($a['user_id'] !== $u['id']) {
            throw new ApiError('You can only withdraw your own applications.', 403);
        }
        if ($a['status'] === 'accepted') {
            throw new ApiError('This application was already accepted.');
        }
        q('DELETE FROM applications WHERE id = ?', [$a['id']]); // its slot booking is released by the foreign key
        return null;
    }

    /** SR-14 status changes: Under review / Shortlisted / Accepted / Rejected. */
    public function updateApplicationStatus(array $in)
    {
        $a = ApplicationRepository::findOrFail(Validator::string($in, 'id', 40));
        Auth::requireClubManager($a['club_id'], 'You can only review applications for your own club.');
        $status = Validator::oneOf($in['status'] ?? '', array_keys(ApplicationWorkflow::STATUS_LABEL), 'status');
        if ($status === 'interview_scheduled') {
            throw new ApiError('Use “Invite to interview” so the student can book a time.');
        }
        if ($status === $a['status']) {
            return null;
        }
        $club = ClubRepository::findOrFail($a['club_id']);
        $body = match ($status) {
            'accepted' => "Congratulations! You’re now a member of {$club['name']}.",
            'rejected' => "{$club['name']} reviewed your application. Unfortunately it wasn’t accepted this time.",
            default => 'Your application status is now ' . ApplicationWorkflow::STATUS_LABEL[$status] . '.',
        };
        tx(function () use ($a, $club, $status, $body) {
            ApplicationWorkflow::finalise($a, $club, $status, [], $body);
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
}
