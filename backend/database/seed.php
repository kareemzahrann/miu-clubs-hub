<?php
/**
 * Command line: load the demo data into the database.
 *   php backend/database/seed.php
 * (Run backend/database/schema.sql first.)
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require __DIR__ . '/../bootstrap.php';
require __DIR__ . '/seeder.php';

date_default_timezone_set('UTC');
try {
    $counts = seed_database();
    echo 'Demo data loaded: ' . implode(', ', array_map(fn($k, $v) => "$v $k", array_keys($counts), $counts)) . PHP_EOL;
    echo 'Log in with any demo account, password: Demo@1234' . PHP_EOL;
} catch (Throwable $e) {
    fwrite(STDERR, 'Seeding failed: ' . $e->getMessage() . PHP_EOL);
    exit(1);
}
