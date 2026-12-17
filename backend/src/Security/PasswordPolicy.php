<?php
/**
 * Password rules (SR-01, NFR-10).
 *
 * At least 8 characters, letters plus a number or symbol. Passwords are stored with bcrypt.
 */
declare(strict_types=1);

final class PasswordPolicy
{
    public static function check(string $pw): void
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
}
