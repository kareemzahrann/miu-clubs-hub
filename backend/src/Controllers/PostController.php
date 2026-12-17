<?php
/**
 * Controller: club posts, likes and saves.
 *
 * Only a club's own manager publishes its posts (SR-03).
 */
declare(strict_types=1);

final class PostController
{
    public const TYPES = ['general', 'announcement', 'recruitment', 'event', 'workshop', 'results', 'gallery'];

    private static function imageList(array $src): array
    {
        $out = [];
        foreach (Validator::array($src, 'images') as $img) {
            // A web link (https://...) or a picture uploaded to this server (api/media?f=...).
            if (is_string($img) && strlen($img) <= 500 && (Validator::isUrl(trim($img)) || ImageStore::isMediaRef(trim($img)))) {
                $out[] = trim($img);
            }
        }
        return array_slice($out, 0, 10);
    }

    /** An event link must point at an event of the same club. */
    private static function checkedEventId(array $src, string $clubId): ?string
    {
        $id = $src['eventId'] ?? null;
        if ($id === null || $id === '') {
            return null;
        }
        if (!is_string($id) || !q_val('SELECT 1 FROM events WHERE id = ? AND club_id = ?', [$id, $clubId])) {
            throw new ApiError('The linked event was not found.');
        }
        return $id;
    }

    // ------------------------------------------------------------------ posts
    public function toggleLike(array $in)
    {
        $u = Auth::requireUser('Log in to like posts.');
        $p = PostRepository::findOrFail(Validator::string($in, 'postId', 40));
        if (q_val('SELECT 1 FROM post_likes WHERE post_id = ? AND user_id = ?', [$p['id'], $u['id']])) {
            q('DELETE FROM post_likes WHERE post_id = ? AND user_id = ?', [$p['id'], $u['id']]);
        } else {
            q('INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)', [$p['id'], $u['id']]);
        }
        return null;
    }

    public function toggleSave(array $in)
    {
        $u = Auth::requireUser('Log in to save posts.');
        $p = PostRepository::findOrFail(Validator::string($in, 'postId', 40));
        if (q_val('SELECT 1 FROM post_saves WHERE post_id = ? AND user_id = ?', [$p['id'], $u['id']])) {
            q('DELETE FROM post_saves WHERE post_id = ? AND user_id = ?', [$p['id'], $u['id']]);
        } else {
            q('INSERT INTO post_saves (post_id, user_id) VALUES (?, ?)', [$p['id'], $u['id']]);
        }
        return null;
    }

    public function createPost(array $in)
    {
        $input = is_array($in['input'] ?? null) ? $in['input'] : [];
        $clubId = Validator::string($input, 'clubId', 40, true, 'Club');
        $u = Auth::requireClubManager($clubId, 'You can only post for the club you manage.');
        if ($u['role'] !== 'club_admin') {
            throw new ApiError('Posts are published by each club’s own manager.', 403);
        }
        $club = ClubRepository::findOrFail($clubId);
        $type = Validator::oneOf($input['type'] ?? 'general', self::TYPES, 'post type');
        $text = Validator::string($input, 'text', 5000, true, 'Post text');
        if (mb_strlen($text) < 10) {
            throw new ApiError('Posts need at least 10 characters.');
        }
        $images = self::imageList($input);
        $eventId = self::checkedEventId($input, $clubId);
        $id = uid('p');
        tx(function () use ($id, $club, $type, $text, $images, $input, $eventId, $u) {
            q('INSERT INTO posts (id, club_id, type, text, images, pinned, event_id, author_name, base_likes, created_at) VALUES (?,?,?,?,?,?,?,?,0,?)', [
                $id, $club['id'], $type, $text, jenc($images), 0, $eventId, preg_replace('/^MIU\s+/', '', $club['name']), now_db(),
            ]);
            $members = array_column(q_all('SELECT user_id FROM memberships WHERE club_id = ? AND user_id <> ?', [$club['id'], $u['id']]), 'user_id');
            Notifier::notify($members, 'post', 'New ' . ($type === 'announcement' ? 'announcement' : 'post') . " from {$club['name']}", mb_substr($text, 0, 90), "/clubs/{$club['id']}?tab=posts");
            ActivityLog::record("{$club['name']} published a new $type post");
        });
        return $id;
    }

    public function updatePost(array $in)
    {
        $p = PostRepository::findOrFail(Validator::string($in, 'id', 40));
        Auth::requireClubManager($p['club_id'], 'You can’t edit this post.');
        $patch = is_array($in['patch'] ?? null) ? $in['patch'] : [];
        $sets = [];
        $params = [];
        if (array_key_exists('text', $patch)) {
            $text = Validator::string($patch, 'text', 5000, true, 'Post text');
            if (mb_strlen($text) < 10) {
                throw new ApiError('Posts need at least 10 characters.');
            }
            $sets[] = 'text = ?';
            $params[] = $text;
        }
        if (array_key_exists('type', $patch)) {
            $sets[] = 'type = ?';
            $params[] = Validator::oneOf($patch['type'], self::TYPES, 'post type');
        }
        if (array_key_exists('images', $patch)) {
            $sets[] = 'images = ?';
            $params[] = jenc(self::imageList($patch));
        }
        // Pinning posts was removed: every post is shown by date and relevance.
        if (array_key_exists('eventId', $patch)) {
            $sets[] = 'event_id = ?';
            $params[] = self::checkedEventId($patch, $p['club_id']);
        }
        if ($sets) {
            $params[] = $p['id'];
            q('UPDATE posts SET ' . implode(', ', $sets) . ' WHERE id = ?', $params);
        }
        return null;
    }

    public function deletePost(array $in)
    {
        $p = PostRepository::findOrFail(Validator::string($in, 'id', 40));
        Auth::requireClubManager($p['club_id'], 'You can’t delete this post.');
        q('DELETE FROM posts WHERE id = ?', [$p['id']]);
        return null;
    }
}
