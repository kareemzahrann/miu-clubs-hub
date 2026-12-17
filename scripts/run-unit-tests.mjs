// Runs all unit tests (no server or database needed):
//   1. TypeScript: bundles tests/unit/ts/tests.ts with esbuild and runs it in Node.
//   2. PHP: php tests/unit/php/run.php   (set PHP=C:\xampp\php\php.exe on Windows if php isn't on the PATH)
// Results go to tests/results/; then scripts/test-report.mjs writes docs/TESTING.md.
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(join(tmpdir(), 'miu-unit-'));
const out = join(dir, 'tests.mjs');
await build({ entryPoints: [join(root, 'tests/unit/ts/tests.ts')], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error', jsx: 'automatic' });
const ts = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });
mkdirSync(join(root, 'tests/results'), { recursive: true });
writeFileSync(join(root, 'tests/results/unit-ts.json'), JSON.stringify(ts.results, null, 2));

console.log('');
const php = spawnSync(process.env.PHP || 'php', [join(root, 'tests/unit/php/run.php')], { stdio: 'inherit' });
if (php.error) console.error(`Could not run PHP (${php.error.message}). Set PHP to the path of php.exe, e.g. C:\\xampp\\php\\php.exe`);

const failed = ts.failed + (php.status === 0 ? 0 : 1);
spawnSync(process.execPath, [join(root, 'scripts/test-report.mjs')], { stdio: 'inherit' });
process.exit(failed ? 1 : 0);
