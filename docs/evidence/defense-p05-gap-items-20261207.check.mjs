// P05 evidence-document integrity only; not a product/security gate or closure receipt.
// Run from the repository root: node docs/evidence/defense-p05-gap-items-20261207.check.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reportPath = path.join(root, 'docs/evidence/defense-p05-gap-items-20261207.md');
const ownerPlan = '/Users/milto/Library/Application Support/BrightPath/roadmap/launch-todos/security-adversarial-loop.md';
const lab = '/Users/milto/Projects/BrightPath-runtime/security-lab';
const report = readFileSync(reportPath, 'utf8');
const plan = readFileSync(ownerPlan, 'utf8');
const part5 = plan.split('## Part 5:')[1]?.split('## Part 6:')[0];
assert.ok(part5, 'owner plan Part 5 must exist');

const rows = (text) => [...text.matchAll(/^\| (\d+) \| (.+)$/gm)].map((match) => {
  const cells = match[0].split('|').slice(1, -1).map((cell) => cell.trim());
  return { id: Number(cells[0]), cells };
});
const sourceRows = rows(part5);
const assessed = rows(report.split('## Ready worker tasks')[0]);
const expectedIds = Array.from({ length: 23 }, (_, index) => index + 1);
assert.deepEqual(sourceRows.map((row) => row.id), expectedIds, 'source must contain exactly items 1-23');
assert.deepEqual(assessed.map((row) => row.id), expectedIds, 'report must contain exactly items 1-23');
const statuses = new Set(['DONE', 'PARTIAL', 'NOT STARTED', 'OWNER/HOSTING']);
for (const row of assessed) {
  assert.equal(row.cells.length, 6, `P${row.id}: expected six columns`);
  assert.ok(row.cells[1].length > 20, `P${row.id}: one-line restatement required`);
  assert.ok(statuses.has(row.cells[3]), `P${row.id}: invalid status`);
  for (const stage of ['NOW', 'HOSTING', 'LAUNCH']) {
    assert.equal(row.cells[2].includes(stage), sourceRows[row.id - 1].cells[3].includes(stage), `P${row.id}: source stage ${stage} drift`);
  }
  assert.match(row.cells[4], /`[^`]+:\d/, `P${row.id}: source-bound evidence required`);
  assert.ok(row.cells[5].length > 50, `P${row.id}: exact remainder or DONE qualification required`);
}

const now = sourceRows.filter((row) => row.cells[3].includes('NOW')).map((row) => row.id);
const launch = sourceRows.filter((row) => row.cells[3].includes('LAUNCH')).map((row) => row.id);
const taskSections = [...report.matchAll(/^### N(\d+) — ([^\n]+)\n([\s\S]*?)(?=^### |^## |$(?![\s\S]))/gm)];
assert.deepEqual(taskSections.map((match) => Number(match[1])), now, 'every source NOW item needs a disposition');
for (const section of taskSections) {
  const id = Number(section[1]);
  const body = section[3];
  if (assessed[id - 1].cells[3] === 'DONE') {
    assert.match(section[2], /DONE/, `N${id}: completed disposition must be explicit`);
    continue;
  }
  for (const label of ['Title:', 'Files to touch', 'Work:', 'Proof/run:', 'Estimate:', 'Docker:']) {
    assert.ok(body.includes(label), `N${id}: missing ${label}`);
  }
  const fileLine = body.split('\n').find((line) => line.startsWith('- Files to touch'));
  const files = [...fileLine.matchAll(/(NEW )?`([^`]+)`/g)];
  assert.ok(files.length > 0 && files.length <= 8, `N${id}: explicit file budget must be 1-8`);
  for (const file of files) {
    if (!file[1]) assert.ok(existsSync(path.join(root, file[2])), `N${id}: nonexistent existing file ${file[2]}`);
  }
  assert.match(body, /minutes/, `N${id}: estimated minutes required`);
}
const launchSections = [...report.matchAll(/^### L(\d+) — ([^\n]+)\n([\s\S]*?)(?=^### |^## |$(?![\s\S]))/gm)];
assert.deepEqual(launchSections.map((match) => Number(match[1])), launch, 'launch acts must match owner Part 5, not the tracker count');
for (const section of launchSections) {
  assert.match(section[3], /Precondition:/, `L${section[1]}: missing precondition`);
  assert.match(section[3], /Act:/, `L${section[1]}: missing act`);
}

// Resolve literal file:line spans only. Shorthand :next-range spans are prose context.
const references = [...report.matchAll(/`([^`\n]+):(\d+(?:-\d+)?(?:,\d+(?:-\d+)?)*)`/g)];
assert.ok(references.length > 50, 'source references unexpectedly disappeared');
const lineCache = new Map();
for (const [, file, ranges] of references) {
  assert.ok(!path.basename(file).startsWith('.env'), 'never inspect a secret env file');
  const resolved = file.startsWith('LAB/')
    ? path.join(lab, file.slice(4))
    : path.isAbsolute(file) ? file : path.join(root, file);
  assert.ok(existsSync(resolved), `reference target missing: ${file}`);
  if (!lineCache.has(resolved)) {
    const text = readFileSync(resolved, 'utf8');
    lineCache.set(resolved, text.endsWith('\n') ? text.split('\n').length - 1 : text.split('\n').length);
  }
  for (const range of ranges.split(',')) {
    const [start, end = start] = range.split('-').map(Number);
    assert.ok(start >= 1 && end >= start && end <= lineCache.get(resolved), `invalid source span ${file}:${range}`);
  }
}

const counts = Object.fromEntries([...statuses].map((status) => [status, assessed.filter((row) => row.cells[3] === status).length]));
console.log(`P05_SOURCE_COUNTS rows=${sourceRows.length} NOW_including_inventory=${now.length} ids=${now.join(',')} LAUNCH=${launch.length} ids=${launch.join(',')}`);
console.log(`PASS P05 document integrity: ${assessed.length} rows; ${now.length} NOW dispositions; ${taskSections.filter((match) => assessed[Number(match[1]) - 1].cells[3] !== 'DONE').length} ready tasks; ${launchSections.length} LAUNCH acts; ${references.length} valid file:line references`);
console.log(`P05_STATUS_COUNTS DONE=${counts.DONE} PARTIAL=${counts.PARTIAL} NOT_STARTED=${counts['NOT STARTED']} OWNER_HOSTING=${counts['OWNER/HOSTING']}`);
console.log('P05_DELIVERABLE docs/evidence/defense-p05-gap-items-20261207.md');
