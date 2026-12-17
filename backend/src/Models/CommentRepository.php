<?php
/**
 * Model for comments on posts (Repository pattern).
 */
declare(strict_types=1);

final class CommentRepository
{
    public const MAX_LENGTH = 500;

    public static function findOrFail(string $id): array
    {
        $c = q_one('SELECT * FROM comments WHERE id = ?', [$id]);
        if (!$c) {
            throw new ApiError('This comment no longer exists.', 404);
        }
        return $c;
    }

    public static function create(string $postId, array $author, string $text): string
    {
        $id = uid('c');
        q('INSERT INTO comments (id, post_id, author_id, author_name, text, created_at) VALUES (?,?,?,?,?,?)', [$id, $postId, $author['id'], $author['name'], $text, now_db()]);
        return $id;
    }

    public static function update(string $id, string $text): void
    {
        q('UPDATE comments SET text = ?, edited_at = ? WHERE id = ?', [$text, now_db(), $id]);
    }

    public static function delete(string $id): void
    {
        q('DELETE FROM comments WHERE id = ?', [$id]);
    }
}
