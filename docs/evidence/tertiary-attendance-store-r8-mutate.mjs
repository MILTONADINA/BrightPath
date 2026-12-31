// Runs every mutation once; each must turn its own check red. Writes the failing lines.
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { mutations, checkFor } from './tertiary-attendance-store-r8-mutations.mjs';
const probe = fileURLToPath(new URL('./tertiary-attendance-store-r8-persistence.mjs', import.meta.url));
const only = process.argv.slice(2);
const names = only.length ? only : [...Object.keys(mutations), 'seal'];
const lines = [];
let survived = 0;
for (const name of names) {
  const run = spawnSync(process.execPath, [probe], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 90000,
    env: { ...process.env, TERTIARY_R8_MUTATION: name } });
  const line = run.stdout.split('\n').find(l => l.startsWith(`FAIL ${checkFor(name)}:`));
  // A mutant that does not load proves nothing: it is INVALID, never killed.
  const loaded = run.stdout.includes('r8 persistence:');
  if (!loaded) { survived += 1; lines.push(`INVALID ${name}: mutant did not load`); }
  else if (run.status === 0 || !line) { survived += 1; lines.push(`SURVIVED ${name} (exit ${run.status})`); }
  else lines.push(`KILLED ${name} -> ${line}`);
  console.log(lines.at(-1));
}
lines.push(`${survived ? 'FAIL' : 'PASS'} r8 mutations: ${names.length - survived}/${names.length} killed`);
console.log(lines.at(-1));
if (!only.length) writeFileSync(new URL('./tertiary-attendance-store-r8-mutations.txt', import.meta.url), `${lines.join('\n')}\n`);
process.exitCode = survived ? 1 : 0;
