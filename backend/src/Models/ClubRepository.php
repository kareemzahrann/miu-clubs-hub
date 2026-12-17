<?php
/**
 * Model for clubs (Repository pattern).
 *
 * Club categories, finding a club and its managers.
 */
declare(strict_types=1);

final class ClubRepository
{
    /** IDs of the club manager accounts of a club. */
    public static function managersOf(string $clubId): array
    {
        return array_column(q_all("SELECT id FROM users WHERE role = 'club_admin' AND managed_club_id = ? AND status = 'active'", [$clubId]), 'id');
    }

    public static function findOrFail(string $clubId): array
    {
        $c = q_one('SELECT * FROM clubs WHERE id = ?', [$clubId]);
        if (!$c) {
            throw new ApiError('Club not found.', 404);
        }
        return $c;
    }

    public const CATEGORIES = [
        'Technology', 'Business & Entrepreneurship', 'Media & Marketing', 'Art & Design',
        'Community Service', 'Sports', 'Academic & Professional',
    ];

    /** Approved clubs with their quiz tags, in the order the site lists clubs (for the quiz, SR-18). */
    public static function forQuiz(): array
    {
        return array_map(
            fn(array $c) => ['id' => $c['id'], 'quizTags' => StatePresenter::quizTags($c['quiz_tags'] ?? null)],
            q_all("SELECT id, quiz_tags FROM clubs WHERE approval = 'approved' ORDER BY created_at, id"),
        );
    }
}
