<?php
/**
 * Sessions, the logged-in user and role checks (SR-02, SR-03, NFR-10).
 *
 * Every controller calls one of the require*() guards before doing anything, so the role is checked
 * on the server for every request, not only hidden in the menu.
 */
declare(strict_types=1);

final class Auth
{
    public static function start(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }
        $days = (int) config('session_days');
        $dir = __DIR__ . '/../../storage/sessions';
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
    public static function login(string $userId, bool $remember): void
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

    public static function logout(): void
    {
        $_SESSION = [];
        $params = session_get_cookie_params();
        setcookie(session_name(), '', ['expires' => time() - 3600, 'path' => $params['path'], 'httponly' => true, 'samesite' => 'Lax']);
        session_destroy();
    }

    /** The logged-in user's row, or null. Suspended or deleted accounts are logged out. */
    public static function user(bool $fresh = false): ?array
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

    public static function requireUser(string $message = 'Log in first.'): array
    {
        $u = self::user();
        if (!$u) {
            throw new ApiError($message, 401);
        }
        return $u;
    }

    public static function isAdmin(?array $u): bool
    {
        return $u !== null && $u['role'] === 'platform_admin';
    }

    private static function canManageClub(?array $u, string $clubId): bool
    {
        if (!$u) {
            return false;
        }
        if ($u['role'] === 'platform_admin') {
            return true;
        }
        return $u['role'] === 'club_admin' && $u['managed_club_id'] === $clubId;
    }

    public static function requireClubManager(string $clubId, string $message): array
    {
        $u = self::requireUser();
        if (!self::canManageClub($u, $clubId)) {
            throw new ApiError($message, 403);
        }
        return $u;
    }

    /** Joining clubs, applying, the quiz and event registration are for students only. */
    public static function requireStudent(string $message): array
    {
        $u = self::requireUser();
        if ($u['role'] !== 'student') {
            throw new ApiError($message, 403);
        }
        return $u;
    }

    public static function requireAdmin(): array
    {
        $u = self::requireUser();
        if (!self::isAdmin($u)) {
            throw new ApiError('Only the Student Activities Office can do this.', 403);
        }
        return $u;
    }
}
