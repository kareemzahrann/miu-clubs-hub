<?php
/**
 * Model for applications (Repository pattern).
 */
declare(strict_types=1);

final class ApplicationRepository
{
    public static function findOrFail(string $id): array
    {
        $a = q_one('SELECT * FROM applications WHERE id = ?', [$id]);
        if (!$a) {
            throw new ApiError('Application not found.', 404);
        }
        return $a;
    }
}
