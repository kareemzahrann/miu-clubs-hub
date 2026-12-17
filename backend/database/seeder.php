<?php
/**
 * Loads the demo data (seed.json, exported from src/data by `npm run seed:export`) into MySQL.
 *
 * The sample data is "relative to now" (an event in 3 days, a post from 5 hours ago), so dates are
 * shifted by the time since seed.json was generated:
 *   - past moments (createdAt, joinedAt, ...) move by the exact time difference;
 *   - scheduled things (event times, deadlines, interview dates) move by whole days, so an event
 *     at 18:00 stays at 18:00.
 */
declare(strict_types=1);

function seed_database(): array
{
    Schema::upgrade(); // add any newer columns to a database made from an older schema.sql
    $file = __DIR__ . '/seed.json';
    $seed = json_decode((string) file_get_contents($file), true);
    if (!is_array($seed) || empty($seed['users'])) {
        throw new RuntimeException("Could not read $file");
    }

    $delta = time() - ts($seed['generatedAt']);
    $dayShift = (int) round($delta / 86400) * 86400;
    // Past moment: exact shift. Returns DATETIME(3) UTC.
    $past = static function (?string $iso) use ($delta): ?string {
        if (!$iso) {
            return null;
        }
        return (new DateTimeImmutable($iso))->setTimezone(utc())->modify(($delta >= 0 ? '+' : '') . $delta . ' seconds')->format('Y-m-d H:i:s.v');
    };
    $sched = static function (?string $iso) use ($dayShift): ?string {
        if (!$iso) {
            return null;
        }
        return (new DateTimeImmutable($iso))->setTimezone(utc())->modify(($dayShift >= 0 ? '+' : '') . $dayShift . ' seconds')->format('Y-m-d H:i:s.v');
    };
    $schedIso = static fn(?string $iso) => $iso ? db_to_iso($sched($iso)) : null;
    $pastIso = static fn(?string $iso) => $iso ? db_to_iso($past($iso)) : null;
    $days = (int) round($dayShift / 86400);
    $shiftDate = static fn(string $ymd) => (new DateTimeImmutable($ymd))->modify(($days >= 0 ? '+' : '') . $days . ' days')->format('Y-m-d');

    $pdo = Database::connection();
    // Keep what real people created: accounts that signed up (or that the administrator made for a
    // new club) and clubs the administrator added. Their posts, events and applications are not kept.
    $seedEmails = array_map('strtolower', array_column($seed['users'], 'email'));
    $seedClubs = array_column($seed['clubs'], 'id');
    // Test accounts (made by the automated tests) are never kept, nor clubs that only they manage.
    $testPattern = (string) (config('mail')['never_send_pattern'] ?? '');
    $candidates = array_values(array_filter(q_all('SELECT * FROM users'), fn($u) => !in_array(strtolower($u['email']), $seedEmails, true)
        && !($testPattern !== '' && @preg_match($testPattern, $u['email']))));
    $managed = array_flip(array_filter(array_column($candidates, 'managed_club_id')));
    $keepClubs = array_values(array_filter(q_all('SELECT * FROM clubs'), fn($c) => !in_array($c['id'], $seedClubs, true) && isset($managed[$c['id']])));
    $keepIds = array_merge($seedClubs, array_column($keepClubs, 'id'));
    $keepUsers = array_values(array_filter($candidates, fn($u) => $u['managed_club_id'] === null || in_array($u['managed_club_id'], $keepIds, true)));

    $pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
    foreach (['login_attempts', 'reminders_sent', 'activity_log', 'emails', 'notifications', 'application_drafts', 'application_history',
        'interview_slots', 'applications', 'event_confirmations', 'event_attendance', 'event_waitlist', 'event_registrations',
        'comments', 'post_saves', 'post_likes', 'posts', 'events', 'memberships', 'users', 'clubs'] as $t) {
        $pdo->exec("DELETE FROM $t");
    }
    $pdo->exec('SET FOREIGN_KEY_CHECKS = 1');

    $hash = password_hash($seed['demoPassword'] ?? 'Demo@1234', PASSWORD_DEFAULT);

    tx(function () use ($seed, $hash, $past, $sched, $schedIso, $pastIso, $shiftDate) {
        foreach ($seed['clubs'] as $c) {
            $r = $c['recruitment'];
            foreach (['startDate', 'deadline'] as $k) {
                if (!empty($r[$k])) {
                    $r[$k] = $schedIso($r[$k]);
                }
            }
            q('INSERT INTO clubs (id, name, short_name, category, tagline, description, mission, cover, quiz_tags, quiz_reason, logo_color, member_count, founded, verified, featured, join_mode, socials, board, recruitment, approval, created_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [
                $c['id'], $c['name'], $c['shortName'], $c['category'], $c['tagline'], $c['description'], $c['mission'], $c['cover'],
                jenc($c['quizTags'] ?? []), $c['quizReason'] ?? null, $c['logoColor'],
                $c['memberCount'], $c['founded'], (int) $c['verified'], (int) $c['featured'], $c['joinMode'], jenc_obj($c['socials'] ?? []),
                jenc($c['board'] ?? []), jenc($r), $c['approval'], $past($c['createdAt']),
            ]);
        }

        foreach ($seed['users'] as $u) {
            $quiz = $u['quizResult'] ?? null;
            if ($quiz) {
                $quiz['takenAt'] = $pastIso($quiz['takenAt'] ?? $seed['generatedAt']);
            }
            q('INSERT INTO users (id, name, email, student_id, faculty, year, role, managed_club_id, avatar, bio, skills, interests, joined_at, password_hash, status, activated, email_notifications, quiz_result)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [
                $u['id'], $u['name'], mb_strtolower($u['email']), $u['studentId'] ?? '', $u['faculty'] ?? '', $u['year'] ?? '', $u['role'],
                $u['managedClubId'] ?? null, $u['avatar'] ?? null, $u['bio'] ?? '', jenc($u['skills'] ?? []), jenc($u['interests'] ?? []),
                $past($u['joinedAt']), $hash, $u['status'] ?? 'active', (int) ($u['activated'] ?? 1), (int) ($u['emailNotifications'] ?? 1),
                $quiz ? jenc($quiz) : null,
            ]);
        }

        foreach ($seed['memberships'] as $m) {
            q('INSERT INTO memberships (user_id, club_id, joined_at, department) VALUES (?,?,?,?)', [$m['userId'], $m['clubId'], $past($m['joinedAt']), $m['department'] ?? null]);
        }

        foreach ($seed['events'] as $e) {
            q('INSERT INTO events (id, club_id, title, type, summary, description, image, start_at, end_at, location, capacity, registration_deadline, schedule, allow_cancel, approval, status, created_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [
                $e['id'], $e['clubId'], $e['title'], $e['type'], $e['summary'], $e['description'], $e['image'], $sched($e['start']), $sched($e['end']),
                $e['location'], $e['capacity'], $sched($e['registrationDeadline']), jenc($e['schedule'] ?? []), (int) $e['allowCancel'],
                $e['approval'], $e['status'] ?? 'active', $past($e['createdAt']),
            ]);
            foreach (['registrations' => 'event_registrations', 'waitlist' => 'event_waitlist', 'attended' => 'event_attendance', 'confirmed' => 'event_confirmations'] as $k => $table) {
                foreach (array_unique($e[$k] ?? []) as $userId) {
                    q("INSERT INTO $table (event_id, user_id) VALUES (?, ?)", [$e['id'], $userId]);
                }
            }
        }

        // Oldest first so newer posts get later rows (display order is by date anyway).
        foreach ($seed['posts'] as $p) {
            $likedBy = array_values(array_unique($p['likedBy'] ?? []));
            q('INSERT INTO posts (id, club_id, type, text, images, pinned, event_id, author_name, base_likes, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)', [
                $p['id'], $p['clubId'], $p['type'], $p['text'], jenc($p['images'] ?? []), (int) $p['pinned'], $p['eventId'] ?? null,
                $p['authorName'], max(0, (int) $p['likes'] - count($likedBy)), $past($p['createdAt']),
            ]);
            foreach ($likedBy as $userId) {
                q('INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)', [$p['id'], $userId]);
            }
            foreach (array_unique($p['savedBy'] ?? []) as $userId) {
                q('INSERT INTO post_saves (post_id, user_id) VALUES (?, ?)', [$p['id'], $userId]);
            }
            foreach ($p['comments'] ?? [] as $c) {
                q('INSERT INTO comments (id, post_id, author_id, author_name, text, created_at) VALUES (?,?,?,?,?,?)', [$c['id'], $p['id'], $c['authorId'] ?: null, $c['authorName'], $c['text'], $past($c['createdAt'])]);
            }
        }

        foreach ($seed['applications'] as $a) {
            $iv = $a['interview'] ?? null;
            if ($iv && !empty($iv['date'])) {
                $iv['date'] = $shiftDate($iv['date']);
            }
            q('INSERT INTO applications (id, club_id, user_id, name, email, student_id, faculty, year, department, motivation, experience, availability, portfolio, status, submitted_at, updated_at, interview, answers, invited_at, slot_id, interview_score, decision_note)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [
                $a['id'], $a['clubId'], $a['userId'], $a['name'], $a['email'], $a['studentId'], $a['faculty'], $a['year'], $a['department'],
                $a['motivation'] ?? '', $a['experience'] ?? '', jenc($a['availability'] ?? []), $a['portfolio'] ?? null, $a['status'],
                $past($a['submittedAt']), $past($a['updatedAt']), $iv ? jenc($iv) : null, jenc_obj($a['answers'] ?? []),
                $past($a['invitedAt'] ?? null), $a['slotId'] ?? null, $a['interviewScore'] ?? null, $a['decisionNote'] ?? null,
            ]);
            foreach ($a['history'] ?? [] as $h) {
                q('INSERT INTO application_history (application_id, status, at) VALUES (?,?,?)', [$a['id'], $h['status'], $past($h['at'])]);
            }
        }

        foreach ($seed['interviewSlots'] as $s) {
            q('INSERT INTO interview_slots (id, club_id, date, start_time, duration_min, mode, location, meeting_link, contact_person, contact_email, instructions, booked_by)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', [
                $s['id'], $s['clubId'], $shiftDate($s['date']), $s['startTime'], $s['durationMin'], $s['mode'], $s['location'], $s['meetingLink'] ?? null,
                $s['contactPerson'], $s['contactEmail'], $s['instructions'], $s['bookedBy'] ?? null,
            ]);
        }

        foreach ($seed['notifications'] as $n) {
            q('INSERT INTO notifications (id, user_id, kind, title, body, link, created_at, is_read, emailed) VALUES (?,?,?,?,?,?,?,?,?)', [
                $n['id'], $n['userId'], $n['kind'], $n['title'], $n['body'], $n['link'], $past($n['createdAt']), (int) $n['read'], (int) ($n['emailed'] ?? 0),
            ]);
        }

        foreach ($seed['activity'] as $a) {
            q('INSERT INTO activity_log (id, text, at) VALUES (?,?,?)', [$a['id'], $a['text'], $past($a['at'])]);
        }
    });

    // Put the kept clubs and accounts back.
    tx(function () use ($keepClubs, $keepUsers) {
        foreach (['clubs' => $keepClubs, 'users' => $keepUsers] as $table => $rows) {
            foreach ($rows as $row) {
                if ($table === 'clubs') {
                    $row['member_count'] = 0;
                }
                $cols = array_keys($row);
                q("INSERT INTO $table (" . implode(', ', $cols) . ') VALUES (' . implode(',', array_fill(0, count($cols), '?')) . ')', array_values($row));
            }
        }
    });

    return ['kept_accounts' => count($keepUsers), 'kept_clubs' => count($keepClubs), 'users' => count($seed['users']), 'clubs' => count($seed['clubs']), 'events' => count($seed['events']), 'posts' => count($seed['posts']), 'applications' => count($seed['applications'])];
}
