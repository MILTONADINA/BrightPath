/**
 * The owner list names the in-service decider of every route the G3.3 scope
 * census reports as undecided. The route set comes from a run of the census,
 * not from the list; each cited line must exist in the cited source file.
 *
 *   node docs/evidence/b86-wave-f-decider-check.mjs
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

const census = spawnSync(
  'pnpm',
  ['--filter', 'backend', 'exec', 'jest',
    'src/common/tenancy/G3.3.catalogue-scope-census', '--coverage=false',
    '--no-color'],
  { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
);
const report = `${census.stdout}${census.stderr}`
  .split('partition pinned')
  .slice(1)
  .join('');
const undecided = [
  ...new Set(
    [...report.matchAll(/^\s*\+\s+"((?:GET|POST|PUT|PATCH|DELETE) \/[^"]+)",?$/gm)]
      .map((m) => m[1]),
  ),
];
const failures = [];
if (undecided.length === 0)
  failures.push('the census run reported no undecided route to compare with');

const list = JSON.parse(read('docs/evidence/b86-wave-f-owner-list.json'));
const groups = list.census_undecided_deciders?.groups ?? [];
const named = groups.flatMap((g) => g.routes);
for (const route of undecided)
  if (named.filter((r) => r === route).length !== 1)
    failures.push(`not named exactly once: ${route}`);
for (const route of named)
  if (!undecided.includes(route))
    failures.push(`named but not undecided: ${route}`);
for (const group of groups) {
  if (!group.decider || !group.evidence?.length)
    failures.push(`group without decider or evidence: ${group.routes[0]}`);
  for (const [file, text] of group.evidence ?? [])
    if (!read(file).includes(text))
      failures.push(`${file} does not contain: ${text}`);
}

for (const failure of failures) console.log(`FAIL ${failure}`);
console.log(
  `${failures.length ? 'FAIL' : 'PASS'}: ${undecided.length} undecided routes, ` +
    `${named.length} named, ${failures.length} problems`,
);
process.exit(failures.length ? 1 : 0);
