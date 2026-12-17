<?php
/**
 * Controller: saving a student's quiz result (SR-19, SR-20).
 */
declare(strict_types=1);

final class QuizController
{
    /**
     * SR-19, SR-20: the student sends their answers; the server calculates the match for every approved
     * club, saves the result on the student's profile (a new attempt replaces the old one) and returns it.
     */
    public function saveQuizResult(array $in): array
    {
        $u = Auth::requireStudent('The club quiz is for students.');
        $answers = QuizService::cleanAnswers($in['answers'] ?? null);
        ['scores' => $scores, 'top' => $top] = QuizService::score($answers, ClubRepository::forQuiz());
        $result = [
            'clubIds' => $top,
            'scores' => $scores ?: new stdClass(),
            'takenAt' => db_to_iso(now_db()),
        ];
        q('UPDATE users SET quiz_result = ? WHERE id = ?', [jenc($result), $u['id']]);
        return $result;
    }
}
