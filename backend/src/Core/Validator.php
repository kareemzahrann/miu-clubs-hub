<?php
/**
 * Input validation for every request (SR-01, NFR-09).
 *
 * Reads a field from the request body, trims and length-checks it, and throws an ApiError with a
 * plain-language message when it is missing or wrong. Used by all controllers.
 */
declare(strict_types=1);

final class Validator
{
    /** Read a required/optional string from an array, trimmed and length-checked. */
    public static function string(array $src, string $key, int $max = 255, bool $required = true, string $label = ''): string
    {
        $v = $src[$key] ?? '';
        if (!is_string($v) && !is_int($v) && !is_float($v)) {
            throw new ApiError(($label ?: $key) . ' must be text.', 400);
        }
        $v = trim((string) $v);
        if ($required && $v === '') {
            throw new ApiError(($label ?: ucfirst($key)) . ' is required.', 400);
        }
        if (mb_strlen($v) > $max) {
            throw new ApiError(($label ?: ucfirst($key)) . " can be up to $max characters.", 400);
        }
        return $v;
    }

    public static function array(array $src, string $key): array
    {
        $v = $src[$key] ?? [];
        if (!is_array($v)) {
            throw new ApiError("$key must be a list.", 400);
        }
        return $v;
    }

    /** A list of short strings (skills, departments...). */
    public static function stringList(array $src, string $key, int $maxItems = 30, int $maxLen = 120): array
    {
        $out = [];
        foreach (self::array($src, $key) as $item) {
            if (!is_string($item)) {
                continue;
            }
            $item = trim($item);
            if ($item !== '' && mb_strlen($item) <= $maxLen) {
                $out[] = $item;
            }
        }
        return array_slice(array_values(array_unique($out)), 0, $maxItems);
    }

    public static function oneOf($value, array $allowed, string $label)
    {
        if (!in_array($value, $allowed, true)) {
            throw new ApiError("Invalid $label.", 400);
        }
        return $value;
    }

    public static function isUrl(string $v): bool
    {
        return (bool) preg_match('#^https?://\S+$#i', $v) && filter_var($v, FILTER_VALIDATE_URL) !== false;
    }
}
