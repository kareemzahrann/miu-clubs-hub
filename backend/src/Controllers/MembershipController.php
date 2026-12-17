<?php
/**
 * Controller: students joining and leaving clubs.
 */
declare(strict_types=1);

final class MembershipController
{
    // ------------------------------------------------------------------ clubs & membership
    public function joinClub(array $in)
    {
        $u = Auth::requireStudent('Only student accounts can join clubs.');
        $club = ClubRepository::findOrFail(Validator::string($in, 'clubId', 40));
        if ($club['approval'] !== 'approved') {
            throw new ApiError('This club is not open yet.');
        }
        if ($club['join_mode'] !== 'open') {
            throw new ApiError('This club requires an application.');
        }
        if (q_val('SELECT 1 FROM memberships WHERE user_id = ? AND club_id = ?', [$u['id'], $club['id']])) {
            throw new ApiError('You’re already a member.');
        }
        tx(function () use ($u, $club) {
            q('INSERT INTO memberships (user_id, club_id, joined_at) VALUES (?,?,?)', [$u['id'], $club['id'], now_db()]);
            q('UPDATE clubs SET member_count = member_count + 1 WHERE id = ?', [$club['id']]);
            Notifier::notify([$u['id']], 'system', "You joined {$club['name']}", 'Their posts now appear in your Following feed.', "/clubs/{$club['id']}");
            Notifier::notify(ClubRepository::managersOf($club['id']), 'system', "New member: {$u['name']}", "{$u['name']} joined {$club['name']}.", "/clubs/{$club['id']}");
            ActivityLog::record("{$u['name']} joined {$club['name']}");
        });
        return null;
    }

    public function leaveClub(array $in)
    {
        $u = Auth::requireUser();
        $clubId = Validator::string($in, 'clubId', 40);
        tx(function () use ($u, $clubId) {
            $n = q('DELETE FROM memberships WHERE user_id = ? AND club_id = ?', [$u['id'], $clubId])->rowCount();
            if ($n) {
                q('UPDATE clubs SET member_count = GREATEST(0, member_count - 1) WHERE id = ?', [$clubId]);
                $club = ClubRepository::findOrFail($clubId);
                Notifier::notify(ClubRepository::managersOf($clubId), 'system', "{$u['name']} left {$club['short_name']}", "{$u['name']} is no longer a member of {$club['name']}.", "/clubs/{$clubId}");
                ActivityLog::record("{$u['name']} left {$club['name']}");
            }
        });
        return null;
    }
}
