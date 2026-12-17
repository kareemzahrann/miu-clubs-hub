<?php
/**
 * Club recommendation quiz (SR-17 to SR-22).
 *
 * The questions, and the scoring that matches a student to clubs. Each answer gives points to
 * interest tags; a club scores the points of the tags it lists (its quiz categories, SR-18), so a club
 * the administrator adds takes part automatically (NFR-18). The calculation runs on the server (SR-19):
 * the browser only receives the question text and sends back the chosen answers.
 */
declare(strict_types=1);

final class QuizService
{
    /** Interests the quiz scores (same list as QUIZ_TAGS in src/types.ts). */
    public const TAGS = ['organizing', 'performing', 'art', 'coding', 'music', 'community', 'sports'];

    /** The 8 questions (NFR-06: no more than 12). Each option gives points to one or more tags. */
    public const QUESTIONS = [
        [
            'q' => 'It’s a free Friday afternoon. What sounds best?',
            'options' => [
                ['text' => 'Helping friends plan a big get-together', 'points' => ['organizing' => 2]],
                ['text' => 'Watching a play or acting out funny scenes', 'points' => ['performing' => 2]],
                ['text' => 'Drawing, painting or making something by hand', 'points' => ['art' => 2]],
                ['text' => 'Solving puzzles or a tricky coding problem', 'points' => ['coding' => 2]],
                ['text' => 'Playing music or singing along to a playlist', 'points' => ['music' => 2]],
                ['text' => 'Playing football or a match with friends', 'points' => ['sports' => 2]],
            ],
        ],
        [
            'q' => 'In a group project, you’re usually the one who…',
            'options' => [
                ['text' => 'Organizes the team and keeps everyone on time', 'points' => ['organizing' => 2]],
                ['text' => 'Presents in front of the class', 'points' => ['performing' => 2, 'organizing' => 1]],
                ['text' => 'Makes the slides look beautiful', 'points' => ['art' => 2]],
                ['text' => 'Figures out the hardest technical part', 'points' => ['coding' => 2]],
                ['text' => 'Keeps the mood up and the energy high', 'points' => ['music' => 1, 'organizing' => 1]],
                ['text' => 'Makes sure nobody is left out and everyone gets help', 'points' => ['community' => 2]],
            ],
        ],
        [
            'q' => 'Which school subject did you enjoy most?',
            'options' => [
                ['text' => 'Maths', 'points' => ['coding' => 2]],
                ['text' => 'Art', 'points' => ['art' => 2]],
                ['text' => 'Music', 'points' => ['music' => 2]],
                ['text' => 'Literature and drama', 'points' => ['performing' => 2]],
                ['text' => 'Activities and school trips', 'points' => ['organizing' => 2]],
                ['text' => 'PE and sports', 'points' => ['sports' => 2]],
                ['text' => 'Social studies', 'points' => ['community' => 2]],
            ],
        ],
        [
            'q' => 'How do you feel about being on a stage?',
            'options' => [
                ['text' => 'I love it, give me the spotlight', 'points' => ['performing' => 2, 'music' => 1]],
                ['text' => 'Fine if I’m performing music', 'points' => ['music' => 2]],
                ['text' => 'I prefer making things happen behind the scenes', 'points' => ['organizing' => 2, 'performing' => 1]],
                ['text' => 'I’d rather my work be seen than me', 'points' => ['art' => 2]],
                ['text' => 'Not my thing, I like quiet focus', 'points' => ['coding' => 2]],
                ['text' => 'I’d rather be on a pitch or a court', 'points' => ['sports' => 2]],
                ['text' => 'I’d rather be helping wherever I’m needed', 'points' => ['community' => 2]],
            ],
        ],
        [
            'q' => 'Pick a weekend plan:',
            'options' => [
                ['text' => 'A coding contest with friends', 'points' => ['coding' => 2]],
                ['text' => 'A concert', 'points' => ['music' => 2]],
                ['text' => 'An art gallery or craft market', 'points' => ['art' => 2]],
                ['text' => 'A theatre show', 'points' => ['performing' => 2]],
                ['text' => 'A football match or a long run', 'points' => ['sports' => 2]],
                ['text' => 'Volunteering at a festival', 'points' => ['organizing' => 2]],
                ['text' => 'A charity drive or a community clean-up', 'points' => ['community' => 2]],
            ],
        ],
        [
            'q' => 'What would you like to get better at this year?',
            'options' => [
                ['text' => 'Problem solving and algorithms', 'points' => ['coding' => 2]],
                ['text' => 'Confidence and public speaking', 'points' => ['performing' => 2, 'organizing' => 1]],
                ['text' => 'Leading a team and running events', 'points' => ['organizing' => 2]],
                ['text' => 'A creative skill like drawing or painting', 'points' => ['art' => 2]],
                ['text' => 'An instrument or my voice', 'points' => ['music' => 2]],
                ['text' => 'Getting fitter or making a sports team', 'points' => ['sports' => 2]],
            ],
        ],
        [
            'q' => 'Your phone’s most used app is probably…',
            'options' => [
                ['text' => 'Spotify or SoundCloud', 'points' => ['music' => 2]],
                ['text' => 'Pinterest or Instagram for art', 'points' => ['art' => 2]],
                ['text' => 'Codeforces, LeetCode or GitHub', 'points' => ['coding' => 2]],
                ['text' => 'Group chats, always planning something', 'points' => ['organizing' => 2]],
                ['text' => 'YouTube for movies, sketches and shows', 'points' => ['performing' => 2]],
                ['text' => 'A fitness or running app', 'points' => ['sports' => 2]],
                ['text' => 'Pages for charities and volunteering', 'points' => ['community' => 2]],
            ],
        ],
        [
            'q' => 'How much time do you want to give a club each week?',
            'options' => [
                ['text' => 'Regular weekly training, I like routine', 'points' => ['coding' => 1, 'music' => 1, 'sports' => 1]],
                ['text' => 'Rehearsals before a big show', 'points' => ['performing' => 1, 'music' => 1]],
                ['text' => 'Busy around events, calm the rest of the time', 'points' => ['organizing' => 1]],
                ['text' => 'A relaxed workshop now and then', 'points' => ['art' => 1]],
                ['text' => 'A few hours a week helping people who need it', 'points' => ['community' => 1]],
            ],
        ],
    ];

    /** The questions as the browser shows them: text only, no points. */
    public static function publicQuestions(): array
    {
        return array_map(fn(array $q) => ['q' => $q['q'], 'options' => array_map(fn(array $o) => ['text' => $o['text']], $q['options'])], self::QUESTIONS);
    }

    /**
     * Checks the answers: one option index per question.
     *
     * @return int[]
     */
    public static function cleanAnswers(mixed $answers): array
    {
        if (!is_array($answers) || count($answers) !== count(self::QUESTIONS)) {
            throw new ApiError('Answer every question of the quiz.', 400);
        }
        $out = [];
        foreach (array_values($answers) as $i => $a) {
            if (!is_int($a) || $a < 0 || $a >= count(self::QUESTIONS[$i]['options'])) {
                throw new ApiError('One of the quiz answers is not valid. Please retake the quiz.', 400);
            }
            $out[] = $a;
        }
        return $out;
    }

    /** Points per tag for a set of answers (answer = option index per question). */
    public static function tagPoints(array $answers): array
    {
        $t = array_fill_keys(self::TAGS, 0);
        foreach ($answers as $i => $a) {
            foreach (self::QUESTIONS[$i]['options'][$a]['points'] ?? [] as $tag => $p) {
                $t[$tag] += $p;
            }
        }
        return $t;
    }

    /**
     * Scores every club and returns the best match(es). A tie keeps every tied club, in the order of
     * the club list, so the result does not change between two views (SR-19). With no points at all
     * there is no match (SR-22: the page then shows a short message and the club list).
     *
     * @param array<array{id: string, quizTags: string[]}> $clubs
     * @return array{scores: array<string, int>, top: string[]}
     */
    public static function score(array $answers, array $clubs): array
    {
        $t = self::tagPoints($answers);
        $scores = [];
        foreach ($clubs as $c) {
            $scores[$c['id']] = array_sum(array_map(fn(string $tag) => $t[$tag] ?? 0, $c['quizTags'] ?? []));
        }
        $max = $scores ? max(0, ...array_values($scores)) : 0;
        $top = $max > 0 ? array_values(array_keys(array_filter($scores, fn(int $s) => $s === $max))) : [];
        return ['scores' => $scores, 'top' => $top];
    }

    /** Highest score a club can reach: the best option for its tags in every question. */
    public static function maxPoints(array $tags): int
    {
        $sum = 0;
        foreach (self::QUESTIONS as $q) {
            $best = 0;
            foreach ($q['options'] as $o) {
                $best = max($best, array_sum(array_map(fn(string $tag) => $o['points'][$tag] ?? 0, $tags)));
            }
            $sum += $best;
        }
        return $sum;
    }
}
