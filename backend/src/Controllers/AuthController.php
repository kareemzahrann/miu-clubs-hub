<?php
/**
 * Controller: sign-up, e-mail activation, login, logout and passwords (SR-01, SR-02).
 */
declare(strict_types=1);

final class AuthController
{
    private const BAD_LOGIN = 'That email and password combination doesn’t match an account. Check for typos and try again.';

    public function login(array $in)
    {
        $email = mb_strtolower(Validator::string($in, 'email', 190, true, 'E-mail'));
        $password = (string) ($in['password'] ?? '');
        $remember = !empty($in['remember']);

        // Brute-force protection: limit failed attempts per address.
        $since = (new DateTimeImmutable('-15 minutes', utc()))->format('Y-m-d H:i:s.v');
        $fails = (int) q_val('SELECT COUNT(*) FROM login_attempts WHERE email = ? AND attempted_at > ?', [$email, $since]);
        if ($fails >= (int) config('max_login_attempts')) {
            throw new ApiError('Too many failed attempts. Wait 15 minutes or reset your password.');
        }

        $u = UserRepository::findByEmail($email);
        if (!$u || !password_verify($password, $u['password_hash'])) {
            q('INSERT INTO login_attempts (email, attempted_at) VALUES (?, ?)', [$email, now_db()]);
            throw new ApiError(self::BAD_LOGIN);
        }
        if ($u['status'] === 'suspended') {
            throw new ApiError('This account is deactivated. Contact the Student Activities Office.');
        }
        if (!$u['activated']) {
            throw new ApiError('NOT_ACTIVATED');
        }
        q('DELETE FROM login_attempts WHERE email = ?', [$email]);
        if (password_needs_rehash($u['password_hash'], PASSWORD_DEFAULT)) {
            q('UPDATE users SET password_hash = ? WHERE id = ?', [password_hash($password, PASSWORD_DEFAULT), $u['id']]);
        }
        Auth::login($u['id'], $remember);
        return null;
    }

    /** One-click login with the ready-made demo accounts (demo mode only). */
    public function demoLogin(array $in)
    {
        if (!config('demo_mode')) {
            throw new ApiError('Demo logins are turned off.', 403);
        }
        $id = Validator::string($in, 'userId', 40);
        if (!in_array($id, config('demo_accounts'), true)) {
            throw new ApiError('That is not a demo account.', 403);
        }
        $u = q_one("SELECT id FROM users WHERE id = ? AND status = 'active' AND activated = 1", [$id]);
        if (!$u) {
            throw new ApiError('That demo account is not available. Try “Reset demo data”.');
        }
        Auth::login($id, true);
        return null;
    }

    public function logout(array $in)
    {
        Auth::logout();
        return null;
    }

    /** SR-01: students sign up with their university e-mail; the account is activated from an e-mailed link. */
    public function register(array $in)
    {
        $name = Validator::string($in, 'name', 120, true, 'Name');
        $email = mb_strtolower(Validator::string($in, 'email', 190, true, 'E-mail'));
        $faculty = Validator::string($in, 'faculty', 120, true, 'Faculty');
        $year = Validator::string($in, 'year', 60, true, 'Academic year');
        $password = (string) ($in['password'] ?? '');

        if (mb_strlen($name) < 3) {
            throw new ApiError('Enter your full name.');
        }
        if ($reason = StudentEmail::error($email)) {
            throw new ApiError($reason);
        }
        // The student ID is the 7 digits in the e-mail (kareem2401469 -> 2401469), so it can't be mistyped.
        $studentId = StudentEmail::parse($email)['studentId'];
        PasswordPolicy::check($password);
        if (UserRepository::findByEmail($email)) {
            throw new ApiError('An account with this email already exists. Try logging in instead.');
        }
        if (q_val('SELECT 1 FROM users WHERE student_id = ?', [$studentId])) {
            throw new ApiError("An account with student ID $studentId already exists. Try logging in instead.");
        }

        if (Notifier::requestLimit('register', $email) === 'ip') {
            throw new ApiError('Too many sign-ups from this network in the last hour. Please try again later.', 429);
        }
        $token = bin2hex(random_bytes(24));
        $id = uid('u');
        tx(function () use ($id, $name, $email, $studentId, $faculty, $year, $password, $token) {
            q('INSERT INTO users (id, name, email, student_id, faculty, year, role, bio, skills, interests, joined_at, password_hash, status, activated, activation_token, email_notifications)
               VALUES (?,?,?,?,?,?,\'student\',\'\',\'[]\',\'[]\',?,?,\'active\',0,?,1)', [
                $id, $name, $email, $studentId, $faculty, $year, now_db(), password_hash($password, PASSWORD_DEFAULT), $token,
            ]);
            $u = ['id' => $id, 'email' => $email];
            Notifier::sendEmail($u, 'Activate your MIU Clubs Hub account', 'Hi ' . Notifier::firstName($name) . ', confirm your e-mail address to activate your student account.', "/activate/$token");
            ActivityLog::record("$name created a student account");
        });
        if (Notifier::deliver() !== null) {
            throw new ApiError('Your account was created, but the activation e-mail could not be sent right now. In a few minutes, try to log in and choose “Resend link”.', 502);
        }
        return $email;
    }

    public function resendActivation(array $in)
    {
        $u = UserRepository::findByEmail(Validator::string($in, 'email', 190, true, 'E-mail'));
        if (!$u || $u['activated']) {
            throw new ApiError('There is no inactive account with that e-mail.');
        }
        $limit = Notifier::requestLimit('resend', $u['email']);
        if ($limit === 'ip') {
            throw new ApiError('Too many requests from this network in the last hour. Please try again later.', 429);
        }
        if ($limit === 'address') {
            throw new ApiError('We already sent several activation e-mails to this address in the last hour. Check your Spam or Junk folder, or try again later.', 429);
        }
        $token = bin2hex(random_bytes(24));
        tx(function () use ($u, $token) {
            q('UPDATE users SET activation_token = ? WHERE id = ?', [$token, $u['id']]);
            Notifier::sendEmail($u, 'Activate your MIU Clubs Hub account', 'Here is a new activation link for your student account.', "/activate/$token");
        });
        if (Notifier::deliver() !== null) {
            throw new ApiError('The activation e-mail could not be sent right now. Please try again in a few minutes.', 502);
        }
        return null;
    }

    public function activateAccount(array $in)
    {
        $token = Validator::string($in, 'token', 80);
        $u = q_one('SELECT * FROM users WHERE activation_token = ? AND activated = 0', [$token]);
        if (!$u) {
            throw new ApiError('This activation link is invalid or has already been used.');
        }
        tx(function () use ($u) {
            q('UPDATE users SET activated = 1, activation_token = NULL WHERE id = ?', [$u['id']]);
            Notifier::notify([$u['id']], 'system', 'Welcome to MIU Clubs Hub', 'Your account is active. Explore clubs, register for events, or take the club quiz.', '/quiz');
        });
        Auth::login($u['id'], true);
        return null;
    }

    /** UR-01: reset a forgotten password through an e-mailed link that expires. */
    public function requestPasswordReset(array $in)
    {
        $email = mb_strtolower(Validator::string($in, 'email', 190, true, 'E-mail'));
        $limit = Notifier::requestLimit('reset', $email);
        if ($limit === 'ip') {
            throw new ApiError('Too many requests from this network in the last hour. Please try again later.', 429);
        }
        $u = UserRepository::findByEmail($email);
        // Same answer whether or not the account exists (or the address hit its hourly limit),
        // so the form can't be used to check which e-mails have accounts.
        if (!$u || !$u['activated'] || $limit === 'address') {
            return null;
        }
        $token = bin2hex(random_bytes(24));
        $expires = (new DateTimeImmutable('+' . (int) config('reset_link_hours') . ' hours', utc()))->format('Y-m-d H:i:s.v');
        tx(function () use ($u, $token, $expires) {
            q('UPDATE users SET reset_token = ?, reset_expires_at = ? WHERE id = ?', [$token, $expires, $u['id']]);
            Notifier::sendEmail($u, 'Reset your MIU Clubs Hub password', 'Use this link to choose a new password. It works for ' . config('reset_link_hours') . ' hours. If you didn’t ask for this, ignore this e-mail.', "/reset/$token");
        });
        // A sending problem is written to backend/storage/mail.log; the answer stays the same,
        // so this form still can't be used to find out which e-mails have accounts.
        Notifier::deliver();
        return null;
    }

    public function resetPassword(array $in)
    {
        $token = Validator::string($in, 'token', 80);
        $password = (string) ($in['password'] ?? '');
        $u = q_one('SELECT * FROM users WHERE reset_token = ? AND reset_expires_at > ?', [$token, now_db()]);
        if (!$u) {
            throw new ApiError('This reset link is invalid, expired or has already been used.');
        }
        PasswordPolicy::check($password);
        q('UPDATE users SET password_hash = ?, reset_token = NULL, reset_expires_at = NULL WHERE id = ?', [password_hash($password, PASSWORD_DEFAULT), $u['id']]);
        q('DELETE FROM login_attempts WHERE email = ?', [$u['email']]);
        return null;
    }

    /** SR-02: every user (including ready-made club and admin accounts) can change their password. */
    public function changePassword(array $in)
    {
        $u = Auth::requireUser();
        $current = (string) ($in['current'] ?? '');
        $next = (string) ($in['next'] ?? '');
        if (!password_verify($current, $u['password_hash'])) {
            throw new ApiError('Your current password is incorrect.');
        }
        PasswordPolicy::check($next);
        if ($current === $next) {
            throw new ApiError('Choose a password different from the current one.');
        }
        q('UPDATE users SET password_hash = ? WHERE id = ?', [password_hash($next, PASSWORD_DEFAULT), $u['id']]);
        session_regenerate_id(true);
        return null;
    }
}
