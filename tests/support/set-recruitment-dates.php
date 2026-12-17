<?php
/**
 * Test helper for the API tests: sets a club's recruitment dates directly in the database.
 * The website refuses past dates (SR-11), so this is the only way to test what happens after recruitment ends.
 *
 *   php tests/support/set-recruitment-dates.php <clubId> <startDate ISO> <deadline ISO>
 */
declare(strict_types=1);
require __DIR__ . '/../../backend/bootstrap.php';

[, $clubId, $start, $deadline] = $argv + [null, null, null, null];
if (!$clubId || !$start || !$deadline) {
    fwrite(STDERR, "Usage: php set-recruitment-dates.php <clubId> <startDate> <deadline>\n");
    exit(1);
}
$r = jdec_arr((string) q_val('SELECT recruitment FROM clubs WHERE id = ?', [$clubId]));
$r['status'] = 'open';
$r['startDate'] = $start;
$r['deadline'] = $deadline;
q('UPDATE clubs SET recruitment = ? WHERE id = ?', [jenc($r), $clubId]);
echo "ok\n";
