// Exports the demo data in src/store/seed.ts to backend/database/seed.json,
// which backend/database/seed.php loads into MySQL.
// Run with:  npm run seed:export   (only needed after editing the seed files in src/data)
import { build } from 'esbuild';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(join(tmpdir(), 'miu-seed-'));
const out = join(dir, 'seed.mjs');

await build({
  entryPoints: [join(root, 'src/store/seed.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: out,
  logLevel: 'error',
});

const { createSeed } = await import(pathToFileURL(out).href);
const seed = createSeed();
// Passwords are hashed again with bcrypt by the PHP seeder; the client-side hashes are dropped.
for (const u of seed.users) delete u.password;
const payload = { generatedAt: new Date().toISOString(), timezoneOffsetMin: new Date().getTimezoneOffset(), demoPassword: 'Demo@1234', ...seed };
writeFileSync(join(root, 'backend/database/seed.json'), JSON.stringify(payload, null, 1));
rmSync(dir, { recursive: true, force: true });
console.log(`seed.json written: ${seed.users.length} users, ${seed.clubs.length} clubs, ${seed.posts.length} posts, ${seed.events.length} events, ${seed.applications.length} applications`);
