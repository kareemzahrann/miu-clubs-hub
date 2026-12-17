<?php
/**
 * Recruitment rules shared by applications and interviews (SR-11, SR-13 to SR-16).
 *
 * Application statuses, the deadline check, the history of every change (NFR-13) and the final decision.
 */
declare(strict_types=1);

final class ApplicationWorkflow
{
    public const STATUS_LABEL = [
        'submitted' => 'Submitted',
        'under_review' => 'Under Review',
        'shortlisted' => 'Shortlisted',
        'interview_scheduled' => 'Interview',
        'accepted' => 'Accepted',
        'rejected' => 'Rejected',
    ];

    /** Null when the club is accepting applications right now, otherwise the reason it isn't. */
    public static function closedReason(array $club): ?string
    {
        $r = jdec_arr($club['recruitment']);
        if ($club['approval'] !== 'approved' || ($r['status'] ?? '') !== 'open') {
            return 'Recruitment for this club isn’t open right now.';
        }
        if (!empty($r['startDate']) && ts($r['startDate']) > time()) {
            return 'This recruitment period hasn’t started yet.';
        }
        if (!empty($r['deadline']) && ts($r['deadline']) < time()) {
            return 'The recruitment period has ended, so new applications aren’t accepted.';
        }
        return null;
    }

    public static function addHistory(string $appId, string $status, string $at): void
    {
        q('INSERT INTO application_history (application_id, status, at) VALUES (?,?,?)', [$appId, $status, $at]);
    }

    /** Moves an application to a final or intermediate status, adding a member on acceptance. */
    public static function finalise(array $a, array $club, string $status, array $extra, string $body): void
    {
        $now = now_db();
        $sets = ['status = ?', 'updated_at = ?'];
        $params = [$status, $now];
        foreach ($extra as $col => $val) {
            $sets[] = "$col = ?";
            $params[] = $val;
        }
        $params[] = $a['id'];
        q('UPDATE applications SET ' . implode(', ', $sets) . ' WHERE id = ?', $params);
        self::addHistory($a['id'], $status, $now);
        if ($status === 'accepted' && !q_val('SELECT 1 FROM memberships WHERE user_id = ? AND club_id = ?', [$a['user_id'], $a['club_id']])) {
            q('INSERT INTO memberships (user_id, club_id, joined_at, department) VALUES (?,?,?,?)', [$a['user_id'], $a['club_id'], $now, $a['department']]);
            q('UPDATE clubs SET member_count = member_count + 1 WHERE id = ?', [$a['club_id']]);
        }
        Notifier::notify([$a['user_id']], 'application', "{$club['name']} updated your application", $body, '/applications');
        ActivityLog::record("{$club['name']} moved {$a['name']} to " . self::STATUS_LABEL[$status]);
    }
}
