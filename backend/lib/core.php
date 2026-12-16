<?php
/**
 * Core helpers: configuration, database connection, JSON request/response, time and ID utilities.
 */
declare(strict_types=1);

/** Thrown by any action to stop with a user-facing message. */
final class ApiError extends RuntimeException
{
    public function __construct(string $message, public readonly int $status = 200)
    {
        parent::__construct($message);
    }
}

function config(?string $key = null)
{
    static $config = null;
    $config ??= require __DIR__ . '/../config.php';
    return $key === null ? $config : ($config[$key] ?? null);
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $c = config('db');
        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $c['host'], $c['port'], $c['name']);
        $pdo = new PDO($dsn, $c['user'], $c['pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_STRINGIFY_FETCHES => false,
        ]);
        $pdo->exec("SET time_zone = '+00:00'");
    }
    return $pdo;
}

/** Run a prepared statement. */
function q(string $sql, array $params = []): PDOStatement
{
    $st = db()->prepare($sql);
    $st->execute($params);
    return $st;
}

function q_all(string $sql, array $params = []): array
{
    return q($sql, $params)->fetchAll();
}

function q_one(string $sql, array $params = []): ?array
{
    $row = q($sql, $params)->fetch();
    return $row === false ? null : $row;
}

function q_val(string $sql, array $params = [])
{
    $v = q($sql, $params)->fetchColumn();
    return $v === false ? null : $v;
}

/** Run $fn inside a transaction (rolled back on any exception). */
function tx(callable $fn)
{
    $pdo = db();
    if ($pdo->inTransaction()) {
        return $fn();
    }
    $pdo->beginTransaction();
    try {
        $result = $fn();
        $pdo->commit();
        return $result;
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
}

// ------------------------------------------------------------------ IDs & JSON

function uid(string $prefix = 'id'): string
{
    return $prefix . '_' . bin2hex(random_bytes(6));
}

function jenc($value): string
{
    return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
}

/** Encode a key/value map, keeping an empty map as {} (not []). */
function jenc_obj($value): string
{
    return (is_array($value) && $value === []) || $value === null ? '{}' : jenc($value);
}

/** Decode JSON stored in the database. Objects stay objects (stdClass) so {} round-trips. */
function jdec(?string $json, $default = null)
{
    if ($json === null || $json === '') {
        return $default;
    }
    $v = json_decode($json, false);
    return $v ?? $default;
}

/** Decode JSON into PHP arrays for server-side logic. */
function jdec_arr(?string $json): array
{
    $v = $json ? json_decode($json, true) : null;
    return is_array($v) ? $v : [];
}

// ------------------------------------------------------------------ time

function utc(): DateTimeZone
{
    static $tz = null;
    return $tz ??= new DateTimeZone('UTC');
}

function local_tz(): DateTimeZone
{
    static $tz = null;
    return $tz ??= new DateTimeZone(config('timezone'));
}

/** Current UTC time in DATETIME(3) format. */
function now_db(): string
{
    return (new DateTimeImmutable('now', utc()))->format('Y-m-d H:i:s.v');
}

/** ISO-8601 string (from the browser) -> DATETIME(3) UTC. Throws on an invalid value. */
function iso_to_db(?string $iso, string $field = 'date'): ?string
{
    if ($iso === null || $iso === '') {
        return null;
    }
    try {
        $d = new DateTimeImmutable($iso);
    } catch (Exception) {
        throw new ApiError("Invalid $field.", 400);
    }
    return $d->setTimezone(utc())->format('Y-m-d H:i:s.v');
}

/** DATETIME(3) UTC -> ISO-8601 with Z, as the React app expects. */
function db_to_iso(?string $value): ?string
{
    if ($value === null) {
        return null;
    }
    return (new DateTimeImmutable($value, utc()))->format('Y-m-d\TH:i:s.v\Z');
}

function ts(string $dbOrIso): int
{
    return (new DateTimeImmutable($dbOrIso, utc()))->getTimestamp();
}

/** A local (university time) date + HH:mm -> unix timestamp. */
function local_ts(string $date, string $time): int
{
    return (new DateTimeImmutable("$date $time", local_tz()))->getTimestamp();
}

// ------------------------------------------------------------------ request input

function body(): array
{
    static $body = null;
    if ($body === null) {
        $raw = file_get_contents('php://input') ?: '';
        $body = $raw === '' ? [] : json_decode($raw, true);
        if (!is_array($body)) {
            throw new ApiError('The request body must be JSON.', 400);
        }
    }
    return $body;
}

/** Read a required/optional string from an array, trimmed and length-checked. */
function str_in(array $src, string $key, int $max = 255, bool $required = true, string $label = ''): string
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

function arr_in(array $src, string $key): array
{
    $v = $src[$key] ?? [];
    if (!is_array($v)) {
        throw new ApiError("$key must be a list.", 400);
    }
    return $v;
}

/** A list of short strings (skills, departments...). */
function str_list(array $src, string $key, int $maxItems = 30, int $maxLen = 120): array
{
    $out = [];
    foreach (arr_in($src, $key) as $item) {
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

function one_of($value, array $allowed, string $label)
{
    if (!in_array($value, $allowed, true)) {
        throw new ApiError("Invalid $label.", 400);
    }
    return $value;
}

function is_url(string $v): bool
{
    return (bool) preg_match('#^https?://\S+$#i', $v) && filter_var($v, FILTER_VALIDATE_URL) !== false;
}

/**
 * Small, safe schema upgrades for databases created by an older schema.sql, so you don't have to
 * re-import the schema after pulling an update. Each step checks first and runs once.
 */
/** Interests the club quiz scores (same list as QUIZ_TAGS in src/types.ts). */
const QUIZ_TAGS = ['organizing', 'performing', 'art', 'coding', 'music', 'community', 'sports'];

function ensure_schema(): void
{
    static $done = false;
    if ($done) {
        return;
    }
    $done = true;
    $hasLogo = (int) q_val("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'clubs' AND COLUMN_NAME = 'logo'");
    if ($hasLogo === 0) {
        db()->exec('ALTER TABLE clubs ADD COLUMN logo VARCHAR(300) NULL AFTER cover');
    }
    if (!(int) q_val("SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'mail_requests'")) {
        db()->exec('CREATE TABLE mail_requests (id INT AUTO_INCREMENT PRIMARY KEY, ip VARCHAR(45) NOT NULL, kind VARCHAR(20) NOT NULL, requested_at DATETIME(3) NOT NULL, INDEX idx_mail_requests (ip, requested_at)) ENGINE=InnoDB');
    }
    if (!(int) q_val("SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'attachments'")) {
        db()->exec('CREATE TABLE attachments (id CHAR(24) NOT NULL PRIMARY KEY, user_id VARCHAR(40) NOT NULL, name VARCHAR(150) NOT NULL, mime VARCHAR(100) NOT NULL, ext VARCHAR(8) NOT NULL, size INT NOT NULL, created_at DATETIME(3) NOT NULL, INDEX idx_attachments_user (user_id)) ENGINE=InnoDB');
    }
    $hasQuiz = (int) q_val("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'clubs' AND COLUMN_NAME = 'quiz_tags'");
    if ($hasQuiz === 0) {
        db()->exec('ALTER TABLE clubs ADD COLUMN quiz_tags TEXT NULL AFTER logo, ADD COLUMN quiz_reason VARCHAR(500) NULL AFTER quiz_tags');
        // The five original clubs keep the quiz matches they had before tags existed.
        $defaults = [
            'utopia' => ['organizing', 'You like organizing, bringing people together and making big days happen.'],
            'theatre' => ['performing', 'You enjoy performing, telling stories and working as a cast.'],
            'warsha' => ['art', 'You’re creative and like making things with your hands.'],
            'acpc' => ['coding', 'You enjoy logic, puzzles and solving hard problems.'],
            'tuners' => ['music', 'Music is a big part of your life and you’d enjoy performing it.'],
        ];
        foreach ($defaults as $id => [$tag, $reason]) {
            q('UPDATE clubs SET quiz_tags = ?, quiz_reason = ? WHERE id = ?', [jenc([$tag]), $reason, $id]);
        }
    }
}
