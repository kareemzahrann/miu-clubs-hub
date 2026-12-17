<?php
/**
 * Model for the activity log (NFR-13).
 *
 * Records who did what and when; shown in the administrator dashboard.
 */
declare(strict_types=1);

final class ActivityLog
{
    public static function record(string $text): void
    {
        q('INSERT INTO activity_log (id, text, at) VALUES (?,?,?)', [uid('act'), mb_substr($text, 0, 500), now_db()]);
    }
}
