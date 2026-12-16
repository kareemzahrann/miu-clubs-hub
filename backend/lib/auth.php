<?php
/**
 * Sessions, the logged-in user and authorization rules.
 * Every permission check happens here on the server: the React app only hides buttons.
 */
declare(strict_types=1);

function start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $days = (int) config('session_days');
    $dir = __DIR__ . '/../storage/sessions';
    if (!is_dir($dir)) {
        @mkdir($dir, 0700, true);
    }
    if (is_dir($dir) && is_writable($dir)) {
        session_save_path($dir);
    }
    ini_set('session.gc_maxlifetime', (string) ($days * 86400));
    ini_set('session.use_strict_mode', '1');
    session_name('MIUCLUBS');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

/** Log a user in. "Remember me" keeps the cookie for session_days, otherwise it ends with the browser. */
function login_session(string $userId, bool $remember): void
{
    session_regenerate_id(true);
    $_SESSION['uid'] = $userId;
    $_SESSION['remember'] = $remember;
    $params = session_get_cookie_params();
    setcookie(session_name(), session_id(), [
        'expires' => $remember ? time() + (int) config('session_days') * 86400 : 0,
        'path' => $params['path'],
        'secure' => $params['secure'],
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function logout_session(): void
{
    $_SESSION = [];
    $params = session_get_cookie_params();
    setcookie(session_name(), '', ['expires' => time() - 3600, 'path' => $params['path'], 'httponly' => true, 'samesite' => 'Lax']);
    session_destroy();
}

/** The logged-in user's row, or null. Suspended or deleted accounts are logged out. */
function current_user(bool $fresh = false): ?array
{
    static $cache = [];
    $id = $_SESSION['uid'] ?? null;
    if (!$id) {
        return null;
    }
    if ($fresh || !array_key_exists($id, $cache)) {
        $u = q_one('SELECT * FROM users WHERE id = ?', [$id]);
        if (!$u || $u['status'] !== 'active' || !$u['activated']) {
            unset($_SESSION['uid']);
            return null;
        }
        $cache[$id] = $u;
    }
    return $cache[$id];
}

function require_user(string $message = 'Log in first.'): array
{
    $u = current_user();
    if (!$u) {
        throw new ApiError($message, 401);
    }
    return $u;
}

function is_platform_admin(?array $u): bool
{
    return $u !== null && $u['role'] === 'platform_admin';
}

function can_manage_club(?array $u, string $clubId): bool
{
    if (!$u) {
        return false;
    }
    if ($u['role'] === 'platform_admin') {
        return true;
    }
    return $u['role'] === 'club_admin' && $u['managed_club_id'] === $clubId;
}

function require_club_manager(string $clubId, string $message): array
{
    $u = require_user();
    if (!can_manage_club($u, $clubId)) {
        throw new ApiError($message, 403);
    }
    return $u;
}

function require_platform_admin(): array
{
    $u = require_user();
    if (!is_platform_admin($u)) {
        throw new ApiError('Only the Student Activities Office can do this.', 403);
    }
    return $u;
}

function check_password_strength(string $pw): void
{
    if (mb_strlen($pw) < 8) {
        throw new ApiError('Use at least 8 characters for the password.');
    }
    if (mb_strlen($pw) > 128) {
        throw new ApiError('Passwords can be up to 128 characters.');
    }
    if (!preg_match('/[A-Za-z]/', $pw) || !preg_match('/[^A-Za-z]/', $pw)) {
        throw new ApiError('The password needs letters and at least one number or symbol.');
    }
}

function is_miu_email(string $email): bool
{
    $domain = preg_quote((string) config('allowed_email_domain'), '/');
    return (bool) preg_match('/^[a-z0-9._%+-]+@' . $domain . '$/i', $email);
}
