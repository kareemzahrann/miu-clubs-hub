<?php
/**
 * Model for posts (Repository pattern).
 */
declare(strict_types=1);

final class PostRepository
{
    public static function findOrFail(string $id): array
    {
        $p = q_one('SELECT * FROM posts WHERE id = ?', [$id]);
        if (!$p) {
            throw new ApiError('Post not found.', 404);
        }
        return $p;
    }
}
