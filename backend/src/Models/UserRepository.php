<?php
/**
 * Model for users (Repository pattern).
 *
 * Looks up accounts and creates club-manager accounts.
 */
declare(strict_types=1);

final class UserRepository
{
    public static function findByEmail(string $email): ?array
    {
        return q_one('SELECT * FROM users WHERE email = ?', [mb_strtolower(trim($email))]);
    }

    /** Creates an active club-manager account for a club. The administrator gives the manager the password. */
    public static function createManager(array $m, string $clubId): string
    {
        $id = uid('u');
        q('INSERT INTO users (id, name, email, student_id, faculty, year, role, managed_club_id, bio, skills, interests, joined_at, password_hash, status, activated, email_notifications)
           VALUES (?,?,?,?,\'Club account\',\'Staff\',\'club_admin\',?,\'\',\'[]\',\'[]\',?,?,\'active\',1,1)', [
            $id, $m['name'], $m['email'], 'CLUB-' . strtoupper(substr($clubId, 0, 20)) . '-' . substr($id, -4), $clubId, now_db(), password_hash($m['password'], PASSWORD_DEFAULT),
        ]);
        return $id;
    }
}
