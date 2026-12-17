<?php
/**
 * View of the MVC structure: builds the JSON the browser receives (Presenter / DTO pattern).
 *
 * Turns database rows into the objects the React app uses, filtered for the person asking:
 * private data (e-mails, student IDs, attendee lists, applications) is only included for the people
 * allowed to see it (NFR-10, NFR-12).
 */
declare(strict_types=1);

final class StatePresenter
{
    public const DATA_VERSION = 6;

    /** Group rows by a column: [key => [values...]] keeping row order. */
    private static function groupColumn(array $rows, string $key, string $value): array
    {
        $out = [];
        foreach ($rows as $r) {
            $out[$r[$key]][] = $r[$value];
        }
        return $out;
    }

    private static function user(array $u, bool $self, bool $full = true): array
    {
        $out = [
            'id' => $u['id'],
            'name' => $u['name'],
            'email' => $u['email'],
            'studentId' => $u['student_id'],
            'faculty' => $u['faculty'],
            'year' => $u['year'],
            'role' => $u['role'],
            'bio' => $u['bio'],
            'skills' => jdec($u['skills'], []),
            'interests' => jdec($u['interests'], []),
            'joinedAt' => db_to_iso($u['joined_at']),
            'status' => $u['status'],
            'activated' => (bool) $u['activated'],
            'emailNotifications' => (bool) $u['email_notifications'],
        ];
        if ($u['managed_club_id'] !== null) {
            $out['managedClubId'] = $u['managed_club_id'];
        }
        if ($u['avatar'] !== null && $u['avatar'] !== '') {
            $out['avatar'] = $u['avatar'];
        }
        if ($self && $u['quiz_result'] !== null) {
            $out['quizResult'] = jdec($u['quiz_result']);
        }
        if ($self && Notifier::isDemoAddress($u['email'])) {
            $out['demoAccount'] = true; // built-in demo account: its e-mails are only in the demo inbox
        }
        if (!$self && !$full) {
            // Public profile only. Club and office accounts keep their contact address.
            if ($u['role'] === 'student') {
                $out['email'] = '';
                $out['studentId'] = '';
            }
            $out['activated'] = true;
            $out['emailNotifications'] = false;
        }
        return $out;
    }

    /** Hides other people in an attendee list, keeping its length and the viewer's own place. */
    private static function maskIds(array $ids, ?string $meId): array
    {
        return array_map(fn($id) => $id === $meId ? $id : 'hidden', $ids);
    }

    /** Club-quiz tags from the database; anything unknown or broken becomes an empty list. */
    /** Club-quiz tags from the database; anything unknown or broken becomes an empty list. */
    public static function quizTags(?string $json): array
    {
        $tags = $json ? json_decode($json, true) : [];
        return is_array($tags) ? array_values(array_intersect(QuizService::TAGS, $tags)) : [];
    }

    private static function club(array $c): array
    {
        return [
            'id' => $c['id'],
            'name' => $c['name'],
            'shortName' => $c['short_name'],
            'category' => $c['category'],
            'tagline' => $c['tagline'],
            'description' => $c['description'],
            'mission' => $c['mission'],
            'cover' => $c['cover'],
            'logo' => $c['logo'] ?? null,
            'quizTags' => self::quizTags($c['quiz_tags'] ?? null),
            'quizReason' => ($c['quiz_reason'] ?? null) ?: null,
            'logoColor' => $c['logo_color'],
            // Real number of members (students with a membership), not a stored figure.
            'memberCount' => (int) ($c['members'] ?? 0),
            'founded' => (int) $c['founded'],
            'verified' => (bool) $c['verified'],
            'featured' => (bool) $c['featured'],
            'joinMode' => $c['join_mode'],
            'socials' => jdec($c['socials'], new stdClass()),
            'board' => jdec($c['board'], []),
            'recruitment' => jdec($c['recruitment'], new stdClass()),
            'approval' => $c['approval'],
            'createdAt' => db_to_iso($c['created_at']),
        ];
    }

    private static function application(array $a, array $history): array
    {
        $out = [
            'id' => $a['id'],
            'clubId' => $a['club_id'],
            'userId' => $a['user_id'],
            'name' => $a['name'],
            'email' => $a['email'],
            'studentId' => $a['student_id'],
            'faculty' => $a['faculty'],
            'year' => $a['year'],
            'department' => $a['department'],
            'motivation' => $a['motivation'],
            'experience' => $a['experience'],
            'availability' => jdec($a['availability'], []),
            'status' => $a['status'],
            'submittedAt' => db_to_iso($a['submitted_at']),
            'updatedAt' => db_to_iso($a['updated_at']),
            'history' => $history,
            'answers' => jdec($a['answers'], new stdClass()),
        ];
        if ($a['portfolio'] !== null) {
            $out['portfolio'] = $a['portfolio'];
        }
        if ($a['interview'] !== null) {
            $out['interview'] = jdec($a['interview']);
        }
        if ($a['invited_at'] !== null) {
            $out['invitedAt'] = db_to_iso($a['invited_at']);
        }
        if ($a['slot_id'] !== null) {
            $out['slotId'] = $a['slot_id'];
        }
        if ($a['interview_score'] !== null) {
            $out['interviewScore'] = (float) $a['interview_score'];
        }
        if ($a['decision_note'] !== null) {
            $out['decisionNote'] = $a['decision_note'];
        }
        return $out;
    }

    public static function build(?array $me): array
    {
        $meId = $me['id'] ?? null;
        $role = $me['role'] ?? null;

        $managedClub = $role === 'club_admin' ? ($me['managed_club_id'] ?? null) : null;
        // Students whose full details this viewer may see (the admin sees everyone).
        $linked = [];
        if ($managedClub) {
            foreach (array_merge(
                q_all('SELECT user_id FROM memberships WHERE club_id = ?', [$managedClub]),
                q_all('SELECT user_id FROM applications WHERE club_id = ?', [$managedClub]),
                q_all('SELECT r.user_id FROM event_registrations r JOIN events e ON e.id = r.event_id WHERE e.club_id = ?', [$managedClub]),
                q_all('SELECT w.user_id FROM event_waitlist w JOIN events e ON e.id = w.event_id WHERE e.club_id = ?', [$managedClub]),
            ) as $r) {
                $linked[$r['user_id']] = true;
            }
        }
        $users = array_map(
            fn($u) => self::user($u, $u['id'] === $meId, $role === 'platform_admin' || isset($linked[$u['id']])),
            q_all('SELECT * FROM users ORDER BY joined_at, id'),
        );

        $clubs = array_map([self::class, 'club'], q_all('SELECT c.*, (SELECT COUNT(*) FROM memberships m JOIN users u ON u.id = m.user_id
            WHERE m.club_id = c.id AND u.role = \'student\') AS members FROM clubs c ORDER BY c.created_at, c.id'));

        // Posts with likes, saves and comments
        $likes = self::groupColumn(q_all('SELECT post_id, user_id FROM post_likes'), 'post_id', 'user_id');
        $saves = $meId ? self::groupColumn(q_all('SELECT post_id, user_id FROM post_saves WHERE user_id = ?', [$meId]), 'post_id', 'user_id') : [];
        $comments = [];
        foreach (q_all('SELECT * FROM comments ORDER BY created_at, id') as $c) {
            $comments[$c['post_id']][] = [
                'id' => $c['id'],
                'authorId' => $c['author_id'] ?? '',
                'authorName' => $c['author_name'],
                'text' => $c['text'],
                'createdAt' => db_to_iso($c['created_at']),
                'editedAt' => $c['edited_at'] ? db_to_iso($c['edited_at']) : null,
            ];
        }
        $posts = [];
        foreach (q_all('SELECT * FROM posts ORDER BY created_at DESC, id') as $p) {
            $likedBy = $likes[$p['id']] ?? [];
            $post = [
                'id' => $p['id'],
                'clubId' => $p['club_id'],
                'type' => $p['type'],
                'text' => $p['text'],
                'images' => jdec($p['images'], []),
                'createdAt' => db_to_iso($p['created_at']),
                'pinned' => (bool) $p['pinned'],
                'likes' => (int) $p['base_likes'] + count($likedBy),
                'likedBy' => $likedBy,
                'savedBy' => $saves[$p['id']] ?? [],
                'comments' => $comments[$p['id']] ?? [],
                'authorName' => $p['author_name'],
            ];
            if ($p['event_id'] !== null) {
                $post['eventId'] = $p['event_id'];
            }
            $posts[] = $post;
        }

        // Events with registrations, waiting list, attendance and confirmations
        $regs = self::groupColumn(q_all('SELECT event_id, user_id FROM event_registrations ORDER BY seq'), 'event_id', 'user_id');
        $wait = self::groupColumn(q_all('SELECT event_id, user_id FROM event_waitlist ORDER BY seq'), 'event_id', 'user_id');
        $att = self::groupColumn(q_all('SELECT event_id, user_id FROM event_attendance'), 'event_id', 'user_id');
        $conf = self::groupColumn(q_all('SELECT event_id, user_id FROM event_confirmations'), 'event_id', 'user_id');
        $events = [];
        foreach (q_all('SELECT * FROM events ORDER BY created_at DESC, id') as $e) {
            $seesPeople = $role === 'platform_admin' || ($managedClub !== null && $managedClub === $e['club_id']);
            $people = static fn(array $ids) => $seesPeople ? $ids : self::maskIds($ids, $meId);
            $events[] = [
                'id' => $e['id'],
                'clubId' => $e['club_id'],
                'title' => $e['title'],
                'type' => $e['type'],
                'summary' => $e['summary'],
                'description' => $e['description'],
                'image' => $e['image'],
                'start' => db_to_iso($e['start_at']),
                'end' => db_to_iso($e['end_at']),
                'location' => $e['location'],
                'capacity' => (int) $e['capacity'],
                'registrationDeadline' => db_to_iso($e['registration_deadline']),
                'registrations' => $people($regs[$e['id']] ?? []),
                'attended' => $people($att[$e['id']] ?? []),
                'schedule' => jdec($e['schedule'], []),
                'allowCancel' => (bool) $e['allow_cancel'],
                'approval' => $e['approval'],
                'createdAt' => db_to_iso($e['created_at']),
                'status' => $e['status'],
                'waitlist' => $people($wait[$e['id']] ?? []),
                'confirmed' => $people($conf[$e['id']] ?? []),
            ];
        }

        // Applications, scoped by role
        if ($role === 'platform_admin') {
            $appRows = q_all('SELECT * FROM applications ORDER BY submitted_at DESC, id');
        } elseif ($role === 'club_admin') {
            $appRows = q_all('SELECT * FROM applications WHERE club_id = ? OR user_id = ? ORDER BY submitted_at DESC, id', [$me['managed_club_id'], $meId]);
        } elseif ($meId) {
            $appRows = q_all('SELECT * FROM applications WHERE user_id = ? ORDER BY submitted_at DESC, id', [$meId]);
        } else {
            $appRows = [];
        }
        $history = [];
        if ($appRows) {
            $ids = array_column($appRows, 'id');
            $in = implode(',', array_fill(0, count($ids), '?'));
            foreach (q_all("SELECT application_id, status, at FROM application_history WHERE application_id IN ($in) ORDER BY at, id", $ids) as $h) {
                $history[$h['application_id']][] = ['status' => $h['status'], 'at' => db_to_iso($h['at'])];
            }
        }
        $applications = array_map(fn($a) => self::application($a, $history[$a['id']] ?? []), $appRows);
        $visibleApps = array_flip(array_column($appRows, 'id'));

        $memberships = array_map(fn($m) => array_filter([
            'userId' => $m['user_id'],
            'clubId' => $m['club_id'],
            'joinedAt' => db_to_iso($m['joined_at']),
            'department' => $m['department'],
        ], fn($v) => $v !== null), q_all('SELECT * FROM memberships ORDER BY joined_at, user_id'));

        // Interview slots: everyone can see free/booked times; who booked is only shown when that application is visible.
        $slots = [];
        foreach (q_all('SELECT * FROM interview_slots ORDER BY date, start_time, id') as $s) {
            $slot = [
                'id' => $s['id'],
                'clubId' => $s['club_id'],
                'date' => $s['date'],
                'startTime' => $s['start_time'],
                'durationMin' => (int) $s['duration_min'],
                'mode' => $s['mode'],
                'location' => $s['location'],
                'contactPerson' => $s['contact_person'],
                'contactEmail' => $s['contact_email'],
                'instructions' => $s['instructions'],
            ];
            if ($s['meeting_link'] !== null) {
                $slot['meetingLink'] = $s['meeting_link'];
            }
            if ($s['booked_by'] !== null) {
                $slot['bookedBy'] = isset($visibleApps[$s['booked_by']]) ? $s['booked_by'] : 'booked';
            }
            $slots[] = $slot;
        }

        $notifications = [];
        $drafts = [];
        $emails = [];
        if ($meId) {
            foreach (q_all('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id', [$meId]) as $n) {
                $notifications[] = [
                    'id' => $n['id'],
                    'userId' => $n['user_id'],
                    'kind' => $n['kind'],
                    'title' => $n['title'],
                    'body' => $n['body'],
                    'link' => $n['link'],
                    'createdAt' => db_to_iso($n['created_at']),
                    'read' => (bool) $n['is_read'],
                    'emailed' => (bool) $n['emailed'],
                ];
            }
            foreach (q_all('SELECT * FROM application_drafts WHERE user_id = ? ORDER BY updated_at DESC', [$meId]) as $d) {
                $drafts[] = [
                    'userId' => $d['user_id'],
                    'clubId' => $d['club_id'],
                    'department' => $d['department'],
                    'answers' => jdec($d['answers'], new stdClass()),
                    'updatedAt' => db_to_iso($d['updated_at']),
                ];
            }
            $emails = array_map([self::class, 'email'], q_all('SELECT * FROM emails WHERE user_id = ? ORDER BY sent_at DESC', [$meId]));
        }

        $activity = $role === 'platform_admin'
            ? array_map(fn($a) => ['id' => $a['id'], 'text' => $a['text'], 'at' => db_to_iso($a['at'])], q_all('SELECT * FROM activity_log ORDER BY at DESC, id LIMIT 50'))
            : [];

        return [
            'version' => self::DATA_VERSION,
            'users' => $users,
            'clubs' => $clubs,
            // Quiz questions (text only; the scoring stays on the server) and each club's best possible score.
            'quiz' => [
                'questions' => QuizService::publicQuestions(),
                'maxPoints' => (object) array_column(array_map(fn(array $c) => [$c['id'], QuizService::maxPoints($c['quizTags'])], $clubs), 1, 0),
            ],
            'posts' => $posts,
            'events' => $events,
            'applications' => $applications,
            'memberships' => $memberships,
            'notifications' => $notifications,
            'activity' => $activity,
            'interviewSlots' => $slots,
            'drafts' => $drafts,
            'emails' => $emails,
            'remindersSent' => [],
        ];
    }

    private static function email(array $m): array
    {
        $out = [
            'id' => $m['id'],
            'to' => $m['to_addr'],
            'userId' => $m['user_id'],
            'subject' => $m['subject'],
            'body' => $m['body'],
            'sentAt' => db_to_iso($m['sent_at']),
        ];
        if ($m['link'] !== null) {
            $out['link'] = $m['link'];
        }
        return $out;
    }
}
