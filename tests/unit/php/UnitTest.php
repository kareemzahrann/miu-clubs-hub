<?php
/**
 * A very small unit-test runner (no extra packages needed).
 *
 * Each case records what the testing document asks for: ID, class/function, scenario, input,
 * expected result, the SRS requirements it covers, and the actual result of this run.
 */
declare(strict_types=1);

final class UnitTest
{
    /** @var array<int, array<string, mixed>> */
    private static array $results = [];

    public static function case(string $id, string $target, string $srs, string $scenario, string $input, string $expected, callable $fn): void
    {
        try {
            $actual = $fn();
            $status = 'Pass';
        } catch (Throwable $e) {
            $actual = $e->getMessage();
            $status = 'Fail';
        }
        self::$results[] = compact('id', 'target', 'srs', 'scenario', 'input', 'expected', 'actual', 'status') + ['lang' => 'PHP'];
        echo ($status === 'Pass' ? '  ✓ ' : '  ✗ ') . "$id $target: $scenario" . ($status === 'Pass' ? '' : "\n      $actual") . "\n";
    }

    /** Fails the case unless $actual equals $expected; returns a short description of the actual value. */
    public static function equals(mixed $expected, mixed $actual): string
    {
        if ($expected !== $actual) {
            throw new RuntimeException('Expected ' . json_encode($expected, JSON_UNESCAPED_UNICODE) . ', got ' . json_encode($actual, JSON_UNESCAPED_UNICODE));
        }
        return json_encode($actual, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    /** Fails unless $fn throws an ApiError whose message matches $pattern; returns the message. */
    public static function throws(string $pattern, callable $fn): string
    {
        try {
            $fn();
        } catch (ApiError $e) {
            if (!preg_match($pattern, $e->getMessage())) {
                throw new RuntimeException('Wrong message: ' . $e->getMessage());
            }
            return 'Refused: “' . $e->getMessage() . '”';
        }
        throw new RuntimeException('Expected an error, but it was accepted');
    }

    public static function truthy(bool $ok, string $what): string
    {
        if (!$ok) {
            throw new RuntimeException("Expected: $what");
        }
        return $what;
    }

    /** Writes the results to tests/results/unit-php.json and returns the number of failures. */
    public static function finish(): int
    {
        @mkdir(__DIR__ . '/../../results', 0755, true);
        file_put_contents(__DIR__ . '/../../results/unit-php.json', json_encode(self::$results, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        $failed = count(array_filter(self::$results, fn($r) => $r['status'] !== 'Pass'));
        echo "\nPHP unit tests: " . (count(self::$results) - $failed) . " passed, $failed failed\n";
        return $failed;
    }
}
