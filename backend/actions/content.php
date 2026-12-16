<?php
/**
 * Posts (likes, saves, comments), clubs and memberships.
 */
declare(strict_types=1);

const POST_TYPES = ['general', 'announcement', 'recruitment', 'event', 'workshop', 'results', 'gallery'];

function post_or_fail(string $id): array
{
    $p = q_one('SELECT * FROM posts WHERE id = ?', [$id]);
    if (!$p) {
        throw new ApiError('Post not found.', 404);
    }
    return $p;
}

function image_list(array $src): array
{
    $out = [];
    foreach (arr_in($src, 'images') as $img) {
        // A web link (https://...) or a picture uploaded to this server (api/media?f=...).
        if (is_string($img) && strlen($img) <= 500 && (is_url(trim($img)) || is_media_ref(trim($img)))) {
            $out[] = trim($img);
        }
    }
    return array_slice($out, 0, 10);
}

/** An event link must point at an event of the same club. */
function checked_event_id(array $src, string $clubId): ?string
{
    $id = $src['eventId'] ?? null;
    if ($id === null || $id === '') {
        return null;
    }
    if (!is_string($id) || !q_val('SELECT 1 FROM events WHERE id = ? AND club_id = ?', [$id, $clubId])) {
        throw new ApiError('The linked event was not found.');
    }
    return $id;
}

// ------------------------------------------------------------------ posts

function action_toggleLike(array $in)
{
    $u = require_user('Log in to like posts.');
    $p = post_or_fail(str_in($in, 'postId', 40));
    if (q_val('SELECT 1 FROM post_likes WHERE post_id = ? AND user_id = ?', [$p['id'], $u['id']])) {
        q('DELETE FROM post_likes WHERE post_id = ? AND user_id = ?', [$p['id'], $u['id']]);
    } else {
        q('INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)', [$p['id'], $u['id']]);
    }
    return null;
}

function action_toggleSave(array $in)
{
    $u = require_user('Log in to save posts.');
    $p = post_or_fail(str_in($in, 'postId', 40));
    if (q_val('SELECT 1 FROM post_saves WHERE post_id = ? AND user_id = ?', [$p['id'], $u['id']])) {
        q('DELETE FROM post_saves WHERE post_id = ? AND user_id = ?', [$p['id'], $u['id']]);
    } else {
        q('INSERT INTO post_saves (post_id, user_id) VALUES (?, ?)', [$p['id'], $u['id']]);
    }
    return null;
}

function action_addComment(array $in)
{
    $u = require_user('Log in to comment.');
    $p = post_or_fail(str_in($in, 'postId', 40));
    $text = trim((string) ($in['text'] ?? ''));
    if ($text === '') {
        throw new ApiError('Write something before posting.');
    }
    if (mb_strlen($text) > 500) {
        throw new ApiError('Comments can be up to 500 characters.');
    }
    q('INSERT INTO comments (id, post_id, author_id, author_name, text, created_at) VALUES (?,?,?,?,?,?)', [uid('c'), $p['id'], $u['id'], $u['name'], $text, now_db()]);
    return null;
}

function action_createPost(array $in)
{
    $input = is_array($in['input'] ?? null) ? $in['input'] : [];
    $clubId = str_in($input, 'clubId', 40, true, 'Club');
    $u = require_club_manager($clubId, 'You can only post for the club you manage.');
    if ($u['role'] !== 'club_admin') {
        throw new ApiError('Posts are published by each club’s own manager.', 403);
    }
    $club = club_or_fail($clubId);
    $type = one_of($input['type'] ?? 'general', POST_TYPES, 'post type');
    $text = str_in($input, 'text', 5000, true, 'Post text');
    if (mb_strlen($text) < 10) {
        throw new ApiError('Posts need at least 10 characters.');
    }
    $images = image_list($input);
    $eventId = checked_event_id($input, $clubId);
    $id = uid('p');
    tx(function () use ($id, $club, $type, $text, $images, $input, $eventId, $u) {
        q('INSERT INTO posts (id, club_id, type, text, images, pinned, event_id, author_name, base_likes, created_at) VALUES (?,?,?,?,?,?,?,?,0,?)', [
            $id, $club['id'], $type, $text, jenc($images), 0, $eventId, preg_replace('/^MIU\s+/', '', $club['name']), now_db(),
        ]);
        $members = array_column(q_all('SELECT user_id FROM memberships WHERE club_id = ? AND user_id <> ?', [$club['id'], $u['id']]), 'user_id');
        notify($members, 'post', 'New ' . ($type === 'announcement' ? 'announcement' : 'post') . " from {$club['name']}", mb_substr($text, 0, 90), "/clubs/{$club['id']}?tab=posts");
        log_activity("{$club['name']} published a new $type post");
    });
    return $id;
}

function action_updatePost(array $in)
{
    $p = post_or_fail(str_in($in, 'id', 40));
    require_club_manager($p['club_id'], 'You can’t edit this post.');
    $patch = is_array($in['patch'] ?? null) ? $in['patch'] : [];
    $sets = [];
    $params = [];
    if (array_key_exists('text', $patch)) {
        $text = str_in($patch, 'text', 5000, true, 'Post text');
        if (mb_strlen($text) < 10) {
            throw new ApiError('Posts need at least 10 characters.');
        }
        $sets[] = 'text = ?';
        $params[] = $text;
    }
    if (array_key_exists('type', $patch)) {
        $sets[] = 'type = ?';
        $params[] = one_of($patch['type'], POST_TYPES, 'post type');
    }
    if (array_key_exists('images', $patch)) {
        $sets[] = 'images = ?';
        $params[] = jenc(image_list($patch));
    }
    // Pinning posts was removed: every post is shown by date and relevance.
    if (array_key_exists('eventId', $patch)) {
        $sets[] = 'event_id = ?';
        $params[] = checked_event_id($patch, $p['club_id']);
    }
    if ($sets) {
        $params[] = $p['id'];
        q('UPDATE posts SET ' . implode(', ', $sets) . ' WHERE id = ?', $params);
    }
    return null;
}

function action_deletePost(array $in)
{
    $p = post_or_fail(str_in($in, 'id', 40));
    require_club_manager($p['club_id'], 'You can’t delete this post.');
    q('DELETE FROM posts WHERE id = ?', [$p['id']]);
    return null;
}

// ------------------------------------------------------------------ clubs & membership

function action_joinClub(array $in)
{
    $u = require_student('Only student accounts can join clubs.');
    $club = club_or_fail(str_in($in, 'clubId', 40));
    if ($club['approval'] !== 'approved') {
        throw new ApiError('This club is not open yet.');
    }
    if ($club['join_mode'] !== 'open') {
        throw new ApiError('This club requires an application.');
    }
    if (q_val('SELECT 1 FROM memberships WHERE user_id = ? AND club_id = ?', [$u['id'], $club['id']])) {
        throw new ApiError('You’re already a member.');
    }
    tx(function () use ($u, $club) {
        q('INSERT INTO memberships (user_id, club_id, joined_at) VALUES (?,?,?)', [$u['id'], $club['id'], now_db()]);
        q('UPDATE clubs SET member_count = member_count + 1 WHERE id = ?', [$club['id']]);
        notify([$u['id']], 'system', "You joined {$club['name']}", 'Their posts now appear in your Following feed.', "/clubs/{$club['id']}");
        log_activity("{$u['name']} joined {$club['name']}");
    });
    return null;
}

function action_leaveClub(array $in)
{
    $u = require_user();
    $clubId = str_in($in, 'clubId', 40);
    tx(function () use ($u, $clubId) {
        $n = q('DELETE FROM memberships WHERE user_id = ? AND club_id = ?', [$u['id'], $clubId])->rowCount();
        if ($n) {
            q('UPDATE clubs SET member_count = GREATEST(0, member_count - 1) WHERE id = ?', [$clubId]);
        }
    });
    return null;
}

/** Club managers edit their club profile and recruitment settings (SR-11, SR-12). */
function action_updateClub(array $in)
{
    $clubId = str_in($in, 'clubId', 40);
    require_club_manager($clubId, 'You can only manage your own club.');
    $before = club_or_fail($clubId);
    $patch = is_array($in['patch'] ?? null) ? $in['patch'] : [];

    $sets = [];
    $params = [];
    $isAdmin = is_platform_admin(current_user());
    foreach (['tagline' => [160, 'Tagline'], 'description' => [3000, 'Description'], 'mission' => [1000, 'Mission']] as $k => [$max, $label]) {
        if (array_key_exists($k, $patch)) {
            $v = str_in($patch, $k, $max, $k === 'description', $label);
            if ($k === 'description' && mb_strlen($v) < 30) {
                throw new ApiError('Describe the club in at least 30 characters. Students read this on the club profile.');
            }
            $sets[] = "$k = ?";
            $params[] = $v;
        }
    }
    if (array_key_exists('logo', $patch)) {
        $logo = trim((string) $patch['logo']);
        if ($logo !== '' && !is_media_ref($logo)) {
            throw new ApiError('Upload the logo again.');
        }
        $sets[] = 'logo = ?';
        $params[] = $logo !== '' ? $logo : null;
    }
    if (array_key_exists('quizTags', $patch)) {
        $sets[] = 'quiz_tags = ?';
        $params[] = jenc(clean_quiz_tags($patch['quizTags']));
    }
    if (array_key_exists('quizReason', $patch)) {
        $v = str_in($patch, 'quizReason', 500, false, 'Why should students join');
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
            $v = str_in($patch, 'name', 80, true, 'Club name');
            if (mb_strlen($v) < 3) {
                throw new ApiError('The club name needs at least 3 characters.');
            }
            if (q_val('SELECT 1 FROM clubs WHERE LOWER(name) = LOWER(?) AND id <> ?', [$v, $before['id']])) {
                throw new ApiError('A club with this name already exists.');
            }
            $sets[] = 'name = ?';
        } elseif ($k === 'shortName') {
            $v = str_in($patch, 'shortName', 20, true, 'Short name');
            if (mb_strlen($v) < 2) {
                throw new ApiError('The short name needs at least 2 characters.');
            }
            $sets[] = 'short_name = ?';
        } elseif ($k === 'category') {
            $v = one_of($patch['category'], CLUB_CATEGORIES, 'category');
            $sets[] = 'category = ?';
        } else {
            $v = one_of($patch['joinMode'], ['application', 'open'], 'how students join');
            $sets[] = 'join_mode = ?';
        }
        $params[] = $v;
    }

    $old = jdec_arr($before['recruitment']);
    $openingNow = false;
    if (isset($patch['recruitment']) && is_array($patch['recruitment'])) {
        $r = clean_recruitment($patch['recruitment']);
        // A cleared date (null) removes the key: the app treats missing and empty the same.
        $merged = array_filter(array_merge($old, $r), fn($v) => $v !== null);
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
            notify($ids, 'recruitment', "{$before['name']} recruitment is open", "A club matching your {$before['category']} interest is now recruiting.", "/clubs/{$before['id']}?tab=recruitment");
            log_activity("{$before['name']} opened recruitment");
        }
    });
    return null;
}

/** Validates the recruitment settings sent by the club manager. Only known keys are kept. */
function clean_recruitment(array $r): array
{
    $out = [];
    if (array_key_exists('status', $r)) {
        $out['status'] = one_of($r['status'], ['open', 'closed', 'soon'], 'recruitment status');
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
            $out[$k] = str_list($r, $k, 30, 300);
        }
    }
    if (array_key_exists('portfolioRequired', $r)) {
        $out['portfolioRequired'] = !empty($r['portfolioRequired']);
    }
    if (array_key_exists('form', $r)) {
        $fields = [];
        $seen = [];
        foreach (arr_in($r, 'form') as $f) {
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
                'type' => one_of($f['type'] ?? 'text', ['text', 'number', 'date', 'choice', 'file'], 'form field type'),
                'required' => !empty($f['required']),
            ];
            if ($field['type'] === 'choice') {
                $field['options'] = str_list($f, 'options', 20, 100);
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

function action_setClubApproval(array $in)
{
    require_platform_admin();
    $club = club_or_fail(str_in($in, 'clubId', 40));
    $approval = one_of($in['approval'] ?? '', ['approved', 'pending', 'rejected'], 'approval');
    tx(function () use ($club, $approval) {
        q('UPDATE clubs SET approval = ? WHERE id = ?', [$approval, $club['id']]);
        log_activity("{$club['name']} was " . ($approval === 'approved' ? 'approved' : ($approval === 'rejected' ? 'rejected' : 'moved back to pending')) . ' by the Student Activities Office');
    });
    return null;
}

/**
 * Administrator only: add a new club. The logo (an uploaded image) and the description are required;
 * both appear on the club's profile page. The club starts with recruitment closed and a default
 * application form, which its manager can change later.
 */
function action_createClub(array $in)
{
    require_platform_admin();
    $input = is_array($in['input'] ?? null) ? $in['input'] : [];
    $name = str_in($input, 'name', 120, true, 'Club name');
    if (mb_strlen($name) < 3) {
        throw new ApiError('The club name needs at least 3 characters.');
    }
    $short = str_in($input, 'shortName', 30, true, 'Short name');
    if (mb_strlen($short) < 2) {
        throw new ApiError('The short name needs at least 2 characters.');
    }
    $category = one_of($input['category'] ?? '', CLUB_CATEGORIES, 'category');
    $tagline = str_in($input, 'tagline', 160, false, 'Tagline');
    $description = str_in($input, 'description', 3000, true, 'Description');
    if (mb_strlen($description) < 30) {
        throw new ApiError('Describe the club in at least 30 characters. Students read this on the club profile.');
    }
    $mission = str_in($input, 'mission', 1000, false, 'Mission');
    $logo = trim((string) ($input['logo'] ?? ''));
    if (!is_media_ref($logo)) {
        throw new ApiError('Upload the club logo.');
    }
    $joinMode = one_of($input['joinMode'] ?? 'application', ['application', 'open'], 'how students join');
    // Club-quiz matching: which interests lead students to this club, and the "why this club" text.
    $quizTags = clean_quiz_tags($input['quizTags'] ?? []);
    // Every club needs a manager account to post, run events and review applications.
    $manager = clean_manager(is_array($input['manager'] ?? null) ? $input['manager'] : []);
    $quizReason = str_in($input, 'quizReason', 500, false, 'Why should students join');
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
    tx(function () use ($id, $name, $short, $category, $tagline, $description, $mission, $logo, $quizTags, $quizReason, $joinMode, $founded, $recruitment, $manager) {
        q('INSERT INTO clubs (id, name, short_name, category, tagline, description, mission, cover, logo, quiz_tags, quiz_reason, logo_color, member_count, founded, verified, featured, join_mode, socials, board, recruitment, approval, created_at)
           VALUES (?,?,?,?,?,?,?,\'\',?,?,?,\'#10284B\',0,?,1,0,?,\'{}\',\'[]\',?,\'approved\',?)', [
            $id, $name, $short, $category, $tagline, $description, $mission, $logo, jenc($quizTags), $quizReason !== '' ? $quizReason : null, $founded, $joinMode, jenc($recruitment), now_db(),
        ]);
        create_manager($manager, $id);
        log_activity("The Student Activities Office added the club $name, managed by {$manager['name']}");
    });
    return $id;
}

/** Quiz interests from input: known tags only, no repeats. */
function clean_quiz_tags($tags): array
{
    $out = [];
    foreach (is_array($tags) ? $tags : [] as $t) {
        $out[] = one_of($t, QUIZ_TAGS, 'quiz interest');
    }
    return array_values(array_unique($out));
}

/** Validates a new club-manager account: name, university e-mail (unused) and a strong password. */
function clean_manager(array $m): array
{
    $name = str_in($m, 'name', 120, true, 'Manager name');
    if (mb_strlen($name) < 3) {
        throw new ApiError('Enter the club manager’s full name.');
    }
    $email = mb_strtolower(str_in($m, 'email', 190, true, 'Manager e-mail'));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || !str_ends_with($email, '@' . config('allowed_email_domain'))) {
        throw new ApiError('The manager’s e-mail must be a university address ending in @' . config('allowed_email_domain') . '.');
    }
    if (find_user_by_email($email)) {
        throw new ApiError('An account with this e-mail already exists. Use another address for the club manager.');
    }
    $password = (string) ($m['password'] ?? '');
    check_password_strength($password);
    return ['name' => $name, 'email' => $email, 'password' => $password];
}

/** Creates an active club-manager account for a club. The administrator gives the manager the password. */
function create_manager(array $m, string $clubId): string
{
    $id = uid('u');
    q('INSERT INTO users (id, name, email, student_id, faculty, year, role, managed_club_id, bio, skills, interests, joined_at, password_hash, status, activated, email_notifications)
       VALUES (?,?,?,?,\'Club account\',\'Staff\',\'club_admin\',?,\'\',\'[]\',\'[]\',?,?,\'active\',1,1)', [
        $id, $m['name'], $m['email'], 'CLUB-' . strtoupper(substr($clubId, 0, 20)) . '-' . substr($id, -4), $clubId, now_db(), password_hash($m['password'], PASSWORD_DEFAULT),
    ]);
    return $id;
}

/** Administrator: add a manager account to an existing club (e.g. one that has none). */
function action_addClubManager(array $in)
{
    require_platform_admin();
    $club = club_or_fail(str_in($in, 'clubId', 40));
    $manager = clean_manager(is_array($in['manager'] ?? null) ? $in['manager'] : []);
    tx(function () use ($club, $manager) {
        create_manager($manager, $club['id']);
        log_activity("{$manager['name']} was made manager of {$club['name']} by the Student Activities Office");
    });
    return null;
}
