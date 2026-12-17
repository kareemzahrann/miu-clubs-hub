<?php
/**
 * Small helper functions used everywhere: settings, database shorthands (through the Database
 * singleton), ids, JSON and dates. Everything else lives in classes under backend/src/.
 */
declare(strict_types=1);

function config(?string $key = null)
{
    static $config = null;
    $config ??= require __DIR__ . '/../../config.php';
    return $key === null ? $config : ($config[$key] ?? null);
}

/** Run a prepared statement. */
function q(string $sql, array $params = []): PDOStatement
{
    $st = Database::connection()->prepare($sql);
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
    $pdo = Database::connection();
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
