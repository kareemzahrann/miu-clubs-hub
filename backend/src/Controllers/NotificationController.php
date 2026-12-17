<?php
/**
 * Controller: reading and deleting notifications (SR-04).
 */
declare(strict_types=1);

final class NotificationController
{
    private static function ownNotification(string $id): void
    {
        $u = Auth::requireUser();
        if (!q_val('SELECT 1 FROM notifications WHERE id = ? AND user_id = ?', [$id, $u['id']])) {
            throw new ApiError('Notification not found.', 404);
        }
    }

    public function markRead(array $in)
    {
        $id = Validator::string($in, 'id', 40);
        self::ownNotification($id);
        q('UPDATE notifications SET is_read = 1 WHERE id = ?', [$id]);
        return null;
    }

    public function markUnread(array $in)
    {
        $id = Validator::string($in, 'id', 40);
        self::ownNotification($id);
        q('UPDATE notifications SET is_read = 0 WHERE id = ?', [$id]);
        return null;
    }

    public function markAllRead(array $in)
    {
        $u = Auth::requireUser();
        q('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [$u['id']]);
        return null;
    }

    public function deleteNotification(array $in)
    {
        $id = Validator::string($in, 'id', 40);
        self::ownNotification($id);
        q('DELETE FROM notifications WHERE id = ?', [$id]);
        return null;
    }
}
