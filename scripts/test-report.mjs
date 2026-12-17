// Builds docs/TESTING.md from the latest test results in tests/results/ (unit-php.json, unit-ts.json, api.json).
// Run after the tests: npm run test:unit (runs this automatically) and npm run test:api.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { API_TESTS, SRS_IDS } from '../tests/traceability.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f, d) => (existsSync(join(root, f)) ? JSON.parse(readFileSync(join(root, f), 'utf8')) : d);
const unit = [...read('tests/results/unit-php.json', []), ...read('tests/results/unit-ts.json', [])].sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
const api = read('tests/results/api.json', { outcomes: [] });
const outcome = new Map(api.outcomes.map((o) => [o.name, o.status]));
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const ids = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

const it = API_TESTS.map(([name, srs], i) => ({ id: `IT-${String(i + 1).padStart(2, '0')}`, name, srs, status: outcome.get(name) ?? 'Not run' }));
const bySrs = new Map(SRS_IDS.map((id) => [id, []]));
for (const t of [...unit, ...it]) for (const id of ids(t.srs)) (bySrs.get(id) ?? bySrs.set(id, []).get(id)).push(t.id);

const passU = unit.filter((t) => t.status === 'Pass').length;
const passI = it.filter((t) => t.status === 'Pass').length;
const lines = [];
lines.push('# Testing document — MIU Clubs Hub (SAMS)', '');
lines.push('Generated from the latest test runs by `scripts/test-report.mjs`. Do not edit by hand: run the tests again.', '');
lines.push(`- **Unit tests:** ${passU} of ${unit.length} passed (${unit.filter((t) => t.lang === 'PHP').length} PHP, ${unit.filter((t) => t.lang === 'TypeScript').length} TypeScript).`);
lines.push(`- **API (integration) tests:** ${passI} of ${it.length} passed${api.ranAt ? ` (run ${api.ranAt.slice(0, 16).replace('T', ' ')} UTC)` : ''}.`, '');
lines.push('## How to run', '');
lines.push('| What | Command | Needs |', '|---|---|---|');
lines.push('| Unit tests (PHP + TypeScript) and this report | `npm run test:unit` | PHP and Node.js (no database) |');
lines.push('| API tests | `npm run test:api` | the site running at http://localhost:8000 with MySQL |', '');
lines.push('Unit tests check one class or function on its own (`tests/unit/php/run.php`, `tests/unit/ts/tests.ts`). API tests send real requests to the running server and check the whole path: validation, permissions, database and the answer (`tests/api.test.mjs`).', '');
lines.push('## 6.1 Unit test cases', '');
lines.push('| Test ID | Class / function | Scenario | Input / setup | Expected result | Actual result / status |', '|---|---|---|---|---|---|');
for (const t of unit) lines.push(`| ${t.id} | \`${cell(t.target)}\` (${t.lang}) | ${cell(t.scenario)} | ${cell(t.input)} | ${cell(t.expected)} | ${cell(t.actual)} — **${t.status}** |`);
lines.push('', '## API (integration) test cases', '');
lines.push('| Test ID | Scenario | SRS ID | Status |', '|---|---|---|---|');
for (const t of it) lines.push(`| ${t.id} | ${cell(t.name)} | ${t.srs} | **${t.status}** |`);
lines.push('', '## 6.2 Test traceability', '');
lines.push('| Test ID | SRS ID |', '|---|---|');
for (const t of [...unit, ...it]) lines.push(`| ${t.id} | ${t.srs} |`);
lines.push('', '### Requirements and the tests that cover them', '');
lines.push('| SRS ID | Tests |', '|---|---|');
for (const [id, tests] of bySrs) lines.push(`| ${id} | ${tests.length ? tests.join(', ') : '— (checked by review or a usability test, see below)'} |`);
lines.push('', 'Requirements without an automated test are about speed, availability, browsers, phones, HTTPS or ease of use (for example NFR-01 to NFR-08, NFR-11, NFR-14, NFR-15). They are checked by hand, by a usability test with new students, or on the production server, not by unit or API tests.');
mkdirSync(join(root, 'docs'), { recursive: true });
writeFileSync(join(root, 'docs/TESTING.md'), lines.join('\n') + '\n');
console.log(`docs/TESTING.md written: ${unit.length} unit tests, ${it.length} API tests.`);
