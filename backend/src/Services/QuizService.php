<?php
/**
 * Club recommendation quiz (SR-17 to SR-22).
 *
 * Interest tags, the quiz questions and the scoring that matches a student to clubs.
 */
declare(strict_types=1);

final class QuizService
{
    /** Interests the club quiz scores (same list as self::TAGS in src/types.ts). */
    public const TAGS = ['organizing', 'performing', 'art', 'coding', 'music', 'community', 'sports'];
}
