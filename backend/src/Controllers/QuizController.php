<?php
/**
 * Controller: saving a student's quiz result (SR-19, SR-20).
 */
declare(strict_types=1);

final class QuizController
{
    /** SR-20: keep the last quiz result on the profile. */
    public function saveQuizResult(array $in)
    {
        $u = Auth::requireStudent('The club quiz is for students.');
        $r = $in['result'] ?? null;
        if (!is_array($r) || !isset($r['clubIds']) || !is_array($r['clubIds'])) {
            throw new ApiError('Invalid quiz result.', 400);
        }
        $clean = [
            'clubIds' => array_values(array_filter($r['clubIds'], 'is_string')),
            'scores' => array_map('floatval', array_filter(is_array($r['scores'] ?? null) ? $r['scores'] : [], 'is_numeric')),
            'takenAt' => db_to_iso(iso_to_db((string) ($r['takenAt'] ?? 'now'), 'quiz date')),
        ];
        if ($clean['scores'] === []) {
            $clean['scores'] = new stdClass();
        }
        q('UPDATE users SET quiz_result = ? WHERE id = ?', [jenc($clean), $u['id']]);
        return null;
    }
}
