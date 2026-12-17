<?php
/**
 * Controller: clubs - add, edit, approve or deactivate, and club managers (SR-03, SR-18, SR-25, NFR-18).
 */
declare(strict_types=1);

final class ClubController
{
    /** Club managers edit their club profile and recruitment settings (SR-11, SR-12). */
    public function updateClub(array $in)
    {
        $clubId = Validator::string($in, 'clubId', 40);
        Auth::requireClubManager($clubId, 'You can only manage your own club.');
        $before = ClubRepository::findOrFail($clubId);
        $patch = is_array($in['patch'] ?? null) ? $in['patch'] : [];

        $sets = [];
        $params = [];
        $isAdmin = Auth::isAdmin(Auth::user());
        foreach (['tagline' => [160, 'Tagline'], 'description' => [3000, 'Description'], 'mission' => [1000, 'Mission']] as $k => [$max, $label]) {
            if (array_key_exists($k, $patch)) {
                $v = Validator::string($patch, $k, $max, $k === 'description', $label);
                if ($k === 'description' && mb_strlen($v) < 30) {
                    throw new ApiError('Describe the club in at least 30 characters. Students read this on the club profile.');
                }
                $sets[] = "$k = ?";
                $params[] = $v;
            }
        }
        if (array_key_exists('logo', $patch)) {
            $logo = trim((string) $patch['logo']);
            if ($logo !== '' && !ImageStore::isMediaRef($logo)) {
                throw new ApiError('Upload the logo again.');
            }
            $sets[] = 'logo = ?';
            $params[] = $logo !== '' ? $logo : null;
        }
        if (array_key_exists('cover', $patch)) {
            // A club always keeps a cover photo: it can be replaced, not removed.
            $cover = trim((string) $patch['cover']);
            if (!ImageStore::isMediaRef($cover)) {
                throw new ApiError('Upload the cover photo again.');
            }
            $sets[] = 'cover = ?';
            $params[] = $cover;
        }
        if (array_key_exists('quizTags', $patch)) {
            $sets[] = 'quiz_tags = ?';
            $params[] = jenc(self::cleanQuizTags($patch['quizTags']));
        }
        if (array_key_exists('quizReason', $patch)) {
            $v = Validator::string($patch, 'quizReason', 500, false, 'Why should students join');
            $sets[] = 'quiz_reason = ?';
            $params[] = $v !== '' ? $v : null;
        }
        // Name, short name, category and how students join: the administrator only.
        foreach (['name', 'shortName', 'category', 'joinMode'] as $k) {
            if (!array_key_exists($k, $patch)) {
                continue;
            }
            if (!$isAdmin) {
                throw new ApiError('Only the Student Activities Office can change the club’s name, category or how students join.', 403);
            }
            if ($k === 'name') {
                $v = Validator::string($patch, 'name', 80, true, 'Club name');
                if (mb_strlen($v) < 3) {
                    throw new ApiError('The club name needs at least 3 characters.');
                }
                if (q_val('SELECT 1 FROM clubs WHERE LOWER(name) = LOWER(?) AND id <> ?', [$v, $before['id']])) {
                    throw new ApiError('A club with this name already exists.');
                }
                $sets[] = 'name = ?';
            } elseif ($k === 'shortName') {
                $v = Validator::string($patch, 'shortName', 20, true, 'Short name');
                if (mb_strlen($v) < 2) {
                    throw new ApiError('The short name needs at least 2 characters.');
                }
                $sets[] = 'short_name = ?';
            } elseif ($k === 'category') {
                $v = Validator::oneOf($patch['category'], ClubRepository::CATEGORIES, 'category');
                $sets[] = 'category = ?';
            } else {
                $v = Validator::oneOf($patch['joinMode'], ['application', 'open'], 'how students join');
                $sets[] = 'join_mode = ?';
            }
            $params[] = $v;
        }

        $old = jdec_arr($before['recruitment']);
        $openingNow = false;
        if (isset($patch['recruitment']) && is_array($patch['recruitment'])) {
            $r = self::cleanRecruitment($patch['recruitment']);
            // A cleared date (null) removes the key: the app treats missing and empty the same.
            $merged = array_filter(array_merge($old, $r), fn($v) => $v !== null);
            // A changed start or end date can't be before today (university time); unchanged dates are kept.
            $todayStart = local_ts((new DateTimeImmutable('now', local_tz()))->format('Y-m-d'), '00:00');
            foreach (['startDate' => 'start date', 'deadline' => 'end date'] as $k => $label) {
                $new = $r[$k] ?? null;
                $changed = $new !== null && (empty($old[$k]) || ts($new) !== ts((string) $old[$k]));
                if ($changed && ts($new) < $todayStart) {
                    throw new ApiError("The recruitment $label can’t be in the past.");
                }
            }
            if (!empty($merged['startDate']) && !empty($merged['deadline']) && ts($merged['deadline']) <= ts($merged['startDate'])) {
                throw new ApiError('The recruitment deadline must be after its start date.');
            }
            $openingNow = ($merged['status'] ?? '') === 'open' && ($old['status'] ?? '') !== 'open';
            $sets[] = 'recruitment = ?';
            $params[] = jenc($merged);
        }

        if (!$sets) {
            return null;
        }
        tx(function () use ($sets, $params, $before, $openingNow) {
            q('UPDATE clubs SET ' . implode(', ', $sets) . ' WHERE id = ?', [...$params, $before['id']]);
            if ($openingNow) {
                // Tell students interested in this category who aren't members yet.
                $students = q_all("SELECT id, interests FROM users WHERE role = 'student' AND status = 'active' AND activated = 1
                                   AND id NOT IN (SELECT user_id FROM memberships WHERE club_id = ?)", [$before['id']]);
                $ids = array_column(array_filter($students, fn($s) => in_array($before['category'], jdec_arr($s['interests']), true)), 'id');
                Notifier::notify($ids, 'recruitment', "{$before['name']} recruitment is open", "A club matching your {$before['category']} interest is now recruiting.", "/clubs/{$before['id']}?tab=recruitment");
                ActivityLog::record("{$before['name']} opened recruitment");
            }
        });
        return null;
    }

    /** Validates the recruitment settings sent by the club manager. Only known keys are kept. */
    private static function cleanRecruitment(array $r): array
    {
        $out = [];
        if (array_key_exists('status', $r)) {
            $out['status'] = Validator::oneOf($r['status'], ['open', 'closed', 'soon'], 'recruitment status');
        }
        foreach (['startDate', 'deadline'] as $k) {
            if (array_key_exists($k, $r)) {
                $v = $r[$k];
                if ($v === null || $v === '') {
                    $out[$k] = null;
                } else {
                    $out[$k] = db_to_iso(iso_to_db((string) $v, $k === 'deadline' ? 'deadline' : 'start date'));
                }
            }
        }
        foreach (['departments', 'requiredSkills', 'preferredExperience', 'eligibility', 'documents', 'process'] as $k) {
            if (array_key_exists($k, $r)) {
                $out[$k] = Validator::stringList($r, $k, 30, 300);
            }
        }
        if (array_key_exists('portfolioRequired', $r)) {
            $out['portfolioRequired'] = !empty($r['portfolioRequired']);
        }
        if (array_key_exists('form', $r)) {
            $fields = [];
            $seen = [];
            foreach (Validator::array($r, 'form') as $f) {
                if (!is_array($f)) {
                    continue;
                }
                $id = preg_replace('/[^A-Za-z0-9_-]/', '', (string) ($f['id'] ?? ''));
                $label = trim((string) ($f['label'] ?? ''));
                if ($id === '' || $label === '' || isset($seen[$id])) {
                    continue;
                }
                $seen[$id] = true;
                $field = [
                    'id' => substr($id, 0, 40),
                    'label' => mb_substr($label, 0, 200),
                    'type' => Validator::oneOf($f['type'] ?? 'text', ['text', 'number', 'date', 'choice', 'file'], 'form field type'),
                    'required' => !empty($f['required']),
                ];
                if ($field['type'] === 'choice') {
                    $field['options'] = Validator::stringList($f, 'options', 20, 100);
                    if (!$field['options']) {
                        throw new ApiError("Add at least one choice for “{$field['label']}”.");
                    }
                }
                if (!empty($f['help']) && is_string($f['help'])) {
                    $field['help'] = mb_substr(trim($f['help']), 0, 300);
                }
                $fields[] = $field;
            }
            if (count($fields) > 30) {
                throw new ApiError('An application form can have up to 30 questions.');
            }
            $out['form'] = $fields;
        }
        return $out;
    }

    public function setClubApproval(array $in)
    {
        Auth::requireAdmin();
        $club = ClubRepository::findOrFail(Validator::string($in, 'clubId', 40));
        $approval = Validator::oneOf($in['approval'] ?? '', ['approved', 'pending', 'rejected'], 'approval');
        tx(function () use ($club, $approval) {
            q('UPDATE clubs SET approval = ? WHERE id = ?', [$approval, $club['id']]);
            ActivityLog::record("{$club['name']} was " . ($approval === 'approved' ? 'approved' : ($approval === 'rejected' ? 'rejected' : 'moved back to pending')) . ' by the Student Activities Office');
        });
        return null;
    }

    /**
     * Administrator only: add a new club. The logo and cover photo (uploaded images) and the description are required;
     * both appear on the club's profile page. The club starts with recruitment closed and a default
     * application form, which its manager can change later.
     */
    public function createClub(array $in)
    {
        Auth::requireAdmin();
        $input = is_array($in['input'] ?? null) ? $in['input'] : [];
        $name = Validator::string($input, 'name', 120, true, 'Club name');
        if (mb_strlen($name) < 3) {
            throw new ApiError('The club name needs at least 3 characters.');
        }
        $short = Validator::string($input, 'shortName', 30, true, 'Short name');
        if (mb_strlen($short) < 2) {
            throw new ApiError('The short name needs at least 2 characters.');
        }
        $category = Validator::oneOf($input['category'] ?? '', ClubRepository::CATEGORIES, 'category');
        $tagline = Validator::string($input, 'tagline', 160, false, 'Tagline');
        $description = Validator::string($input, 'description', 3000, true, 'Description');
        if (mb_strlen($description) < 30) {
            throw new ApiError('Describe the club in at least 30 characters. Students read this on the club profile.');
        }
        $mission = Validator::string($input, 'mission', 1000, false, 'Mission');
        $logo = trim((string) ($input['logo'] ?? ''));
        if (!ImageStore::isMediaRef($logo)) {
            throw new ApiError('Upload the club logo.');
        }
        $cover = trim((string) ($input['cover'] ?? ''));
        if (!ImageStore::isMediaRef($cover)) {
            throw new ApiError('Upload a cover photo for the club.');
        }
        $joinMode = Validator::oneOf($input['joinMode'] ?? 'application', ['application', 'open'], 'how students join');
        // Club-quiz matching: which interests lead students to this club, and the "why this club" text.
        $quizTags = self::cleanQuizTags($input['quizTags'] ?? []);
        // Every club needs a manager account to post, run events and review applications.
        $manager = self::cleanManager(is_array($input['manager'] ?? null) ? $input['manager'] : []);
        $quizReason = Validator::string($input, 'quizReason', 500, false, 'Why should students join');
        $founded = (int) ($input['founded'] ?? date('Y'));
        if ($founded < 1996 || $founded > (int) date('Y')) {
            throw new ApiError('The founding year must be between 1996 and this year.');
        }
        if (q_val('SELECT 1 FROM clubs WHERE LOWER(name) = LOWER(?)', [$name])) {
            throw new ApiError('A club with this name already exists.');
        }

        // Readable id from the short name: "Robotics Club" -> "robotics-club" (adds -2, -3 if taken).
        $base = trim(preg_replace('/[^a-z0-9]+/', '-', mb_strtolower($short)), '-') ?: 'club';
        $base = substr($base, 0, 30);
        $id = $base;
        for ($i = 2; q_val('SELECT 1 FROM clubs WHERE id = ?', [$id]); $i++) {
            $id = "$base-$i";
        }

        $recruitment = [
            'status' => 'closed',
            'departments' => [],
            'requiredSkills' => [],
            'preferredExperience' => [],
            'eligibility' => ['Any MIU student'],
            'documents' => [],
            'process' => ['Fill in the online application form', 'Interview', 'Final decision'],
            'portfolioRequired' => false,
            'form' => [
                ['id' => 'why', 'label' => 'Why do you want to join this club?', 'type' => 'text', 'required' => true],
                ['id' => 'experience', 'label' => 'Relevant skills and previous experience', 'type' => 'text', 'required' => true],
                ['id' => 'availability', 'label' => 'When are you usually free?', 'type' => 'choice', 'required' => true, 'options' => ['Weekday afternoons', 'Weekday evenings', 'Weekends', 'Flexible']],
            ],
        ];
        tx(function () use ($id, $name, $short, $category, $tagline, $description, $mission, $cover, $logo, $quizTags, $quizReason, $joinMode, $founded, $recruitment, $manager) {
            q('INSERT INTO clubs (id, name, short_name, category, tagline, description, mission, cover, logo, quiz_tags, quiz_reason, logo_color, member_count, founded, verified, featured, join_mode, socials, board, recruitment, approval, created_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,\'#10284B\',0,?,1,0,?,\'{}\',\'[]\',?,\'approved\',?)', [
                $id, $name, $short, $category, $tagline, $description, $mission, $cover, $logo, jenc($quizTags), $quizReason !== '' ? $quizReason : null, $founded, $joinMode, jenc($recruitment), now_db(),
            ]);
            UserRepository::createManager($manager, $id);
            ActivityLog::record("The Student Activities Office added the club $name, managed by {$manager['name']}");
        });
        return $id;
    }

    /** Quiz interests from input: known tags only, no repeats. */
    private static function cleanQuizTags($tags): array
    {
        $out = [];
        foreach (is_array($tags) ? $tags : [] as $t) {
            $out[] = Validator::oneOf($t, QuizService::TAGS, 'quiz interest');
        }
        return array_values(array_unique($out));
    }

    /** Validates a new club-manager account: name, university e-mail (unused) and a strong password. */
    private static function cleanManager(array $m): array
    {
        $name = Validator::string($m, 'name', 120, true, 'Manager name');
        if (mb_strlen($name) < 3) {
            throw new ApiError('Enter the club manager’s full name.');
        }
        $email = mb_strtolower(Validator::string($m, 'email', 190, true, 'Manager e-mail'));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || !str_ends_with($email, '@' . config('allowed_email_domain'))) {
            throw new ApiError('The manager’s e-mail must be a university address ending in @' . config('allowed_email_domain') . '.');
        }
        if (UserRepository::findByEmail($email)) {
            throw new ApiError('An account with this e-mail already exists. Use another address for the club manager.');
        }
        $password = (string) ($m['password'] ?? '');
        PasswordPolicy::check($password);
        return ['name' => $name, 'email' => $email, 'password' => $password];
    }

    /** Administrator: add a manager account to an existing club (e.g. one that has none). */
    public function addClubManager(array $in)
    {
        Auth::requireAdmin();
        $club = ClubRepository::findOrFail(Validator::string($in, 'clubId', 40));
        $manager = self::cleanManager(is_array($in['manager'] ?? null) ? $in['manager'] : []);
        tx(function () use ($club, $manager) {
            UserRepository::createManager($manager, $club['id']);
            ActivityLog::record("{$manager['name']} was made manager of {$club['name']} by the Student Activities Office");
        });
        return null;
    }
}
