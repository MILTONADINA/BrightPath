import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { argv } from 'node:process';

const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const committed = argv.includes('--committed');
const prior = committed ? 'HEAD^' : 'HEAD';
const changed = [
  ...new Set(
    [git('diff', '--name-only', prior), git('ls-files', '--others', '--exclude-standard')]
      .join('\n')
      .trim()
      .split('\n')
      .filter(Boolean)
  ),
];
assert(changed.length > 0, 'the bounded change must be present');
assert(
  changed.every((path) => /^(backend|docs)\//.test(path)),
  'all changed paths must remain inside the authorized backend/docs scope'
);
const forbidden =
  /\bas\s+(?:any|never)\b|\bas\s+unknown\s+as\b|eslint[-]disable|ts[-](?:ignore|expect-error)/;
const comparison = committed ? 'origin/dev...HEAD' : git('merge-base', 'origin/dev', 'HEAD').trim();
const added = git('diff', comparison, '--unified=0')
  .split('\n')
  .filter((line) => line.startsWith('+') && !line.startsWith('+++'));
assert(!added.some((line) => forbidden.test(line)), 'no prohibited additions');
const code = changed.filter((path) => /^backend\/.*\.ts$/.test(path));
assert.equal(code.length, 6, 'exactly the six bounded backend files change');
for (const path of code) {
  const text = readFileSync(path, 'utf8');
  if (path.endsWith('.spec.ts')) {
    assert(!/\b(?:it|test|describe)\.(?:skip|only)\b/.test(text));
    const original = git('show', `${prior}:${path}`);
    assert(
      (text.match(/\bexpect\(/g) ?? []).length >= (original.match(/\bexpect\(/g) ?? []).length,
      `assertion count must not fall: ${path}`
    );
  } else {
    const lines = text.trimEnd().split('\n').length;
    if (path.endsWith('.service.ts')) assert(lines <= 200, path);
    if (path.endsWith('.controller.ts')) assert(lines <= 150, path);
  }
}
assert(!changed.some((path) => /b60-unconfirmed-u[245]-/.test(path)), 'U2/U4/U5 are untouched');
const pkg = JSON.parse(readFileSync('backend/package.json', 'utf8'));
assert.equal(pkg.jest.testRegex, '.*\\.spec\\.ts$');
assert(
  !git('ls-files', '--others', '--exclude-standard')
    .split('\n')
    .some((path) => /^backend\/.*\.spec\.ts$/.test(path)),
  'no new test file needs additional registration'
);
const report = readFileSync('docs/evidence/b60-u13-resumed-report.md', 'utf8');
assert(report.includes('Remaining sweep sites'));
assert(report.includes('DECISIONS TAKEN'));
assert(report.includes('NOT RUN (orchestrator)'));
console.log(
  'SELF_CHECK_PASS: scope, prohibited additions, assertion counts, source caps, existing Jest discovery, and U2/U4/U5 isolation'
);
console.log('FULL_BACKEND_SUITE: NOT RUN (orchestrator)');
console.log('U13_SELF_CHECK_EXIT=0');
