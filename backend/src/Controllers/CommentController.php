<?php
/**
 * Controller: comments on posts (create, edit, delete).
 *
 * Any logged-in user can comment. The author can edit or delete their own comment; the administrator
 * and the manager of the post's club can delete any comment on that post (moderation, logged: NFR-13).
 */
declare(strict_types=1);

final class CommentController
{
    public function addComment(array $in): string
    {
        $u = Auth::requireUser('Log in to comment.');
        $p = PostRepository::findOrFail(Validator::string($in, 'postId', 40));
        return CommentRepository::create($p['id'], $u, self::text($in));
    }

    public function updateComment(array $in): null
    {
        $u = Auth::requireUser('Log in to edit a comment.');
        $c = CommentRepository::findOrFail(Validator::string($in, 'commentId', 40));
        if ($c['author_id'] !== $u['id']) {
            throw new ApiError('You can only edit your own comments.', 403);
        }
        CommentRepository::update($c['id'], self::text($in));
        return null;
    }

    public function deleteComment(array $in): null
    {
        $u = Auth::requireUser('Log in to delete a comment.');
        $c = CommentRepository::findOrFail(Validator::string($in, 'commentId', 40));
        $own = $c['author_id'] === $u['id'];
        $post = PostRepository::findOrFail($c['post_id']);
        if (!$own && !Auth::canManageClub($u, $post['club_id'])) {
            throw new ApiError('You can only delete your own comments.', 403);
        }
        tx(function () use ($c, $u, $own, $post) {
            CommentRepository::delete($c['id']);
            if (!$own) {
                $club = ClubRepository::findOrFail($post['club_id']);
                ActivityLog::record("{$u['name']} removed a comment by {$c['author_name']} on a {$club['short_name']} post");
            }
        });
        return null;
    }

    /** The comment text: required, at most 500 characters. */
    private static function text(array $in): string
    {
        $text = trim((string) ($in['text'] ?? ''));
        if ($text === '') {
            throw new ApiError('Write something before posting.');
        }
        if (mb_strlen($text) > CommentRepository::MAX_LENGTH) {
            throw new ApiError('Comments can be up to 500 characters.');
        }
        return $text;
    }
}
