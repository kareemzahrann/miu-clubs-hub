<?php
/**
 * Student e-mail format nameYYNNNNN@miuegypt.edu.eg (SR-01).
 *
 * Parses the e-mail into name, entry year and student ID, and explains what is wrong when it does not match.
 */
declare(strict_types=1);

final class StudentEmail
{
    /** Any university address (students and the ready-made staff accounts such as acpc@...). */
    private static function isMiu(string $email): bool
    {
        $domain = preg_quote((string) config('allowed_email_domain'), '/');
        return (bool) preg_match('/^[a-z0-9._%+-]+@' . $domain . '$/i', $email);
    }

    /**
     * Student e-mails: name + 2-digit entry year + 5-digit number, e.g. kareem2401469@miuegypt.edu.eg.
     * The 7 digits are the student ID (2401469). Returns null when the address doesn't have that shape.
     */
    public static function parse(string $email): ?array
    {
        $domain = preg_quote((string) config('allowed_email_domain'), '/');
        if (!preg_match('/^([a-z]+)(\d{2})(\d{5})@' . $domain . '$/i', trim($email), $m)) {
            return null;
        }
        return ['name' => strtolower($m[1]), 'year' => (int) $m[2], 'studentId' => $m[2] . $m[3]];
    }

    /** Why a student e-mail is not acceptable, or null when it is. */
    public static function error(string $email): ?string
    {
        $p = self::parse($email);
        if ($p === null) {
            return 'Use your MIU student e-mail: your name followed by your 7-digit student ID, for example kareem2401469@' . config('allowed_email_domain') . '.';
        }
        $min = (int) config('min_student_year');
        $current = (int) (new DateTimeImmutable('now', new DateTimeZone((string) config('timezone'))))->format('y');
        if ($p['year'] < $min || $p['year'] > $current) {
            return sprintf('The year in your e-mail (%02d) doesn’t look right. The first two digits of your student ID are the year you joined MIU.', $p['year']);
        }
        return null;
    }
}
