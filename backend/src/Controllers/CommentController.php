<?php
/**
 * Controller: comments on posts (create, edit, delete).
 */
declare(strict_types=1);

final class CommentController
{
    public function addComment(array $in)
    {
        $u = Auth::requireUser('Log in to comment.');
        $p = PostRepository::findOrFail(Validator::string($in, 'postId', 40));
        $text = trim((string) ($in['text'] ?? ''));
        if ($text === '') {
            throw new ApiError('Write something before posting.');
        }
        if (mb_strlen($text) > 500) {
            throw new ApiError('Comments can be up to 500 characters.');
        }
        q('INSERT INTO comments (id, post_id, author_id, author_name, text, created_at) VALUES (?,?,?,?,?,?)', [uid('c'), $p['id'], $u['id'], $u['name'], $text, now_db()]);
        return null;
    }
}
