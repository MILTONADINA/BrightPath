// Contract tests for docs/ops/LAUNCH_PACKET.md, clauses LP-1..LP-7 (its section 5).
// Run: node --test docs/ops/launch-packet.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const PACKET_PATH = 'docs/ops/LAUNCH_PACKET.md';
const DECISIONS = 'docs/product/owner-decisions';
const RECORD_PATH = `${DECISIONS}/OWNER_DECISIONS_2026-10-07.md`;

const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const lines = (path) => read(path).split('\n');
const markdownUnder = (dir) =>
  readdirSync(join(ROOT, dir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => relative(ROOT, join(entry.parentPath, entry.name)))
    .sort();

const packet = read(PACKET_PATH);
const section = (number) => {
  const start = packet.indexOf(`\n## ${number}. `);
  if (start < 0) return '';
  const next = packet.indexOf('\n## ', start + 1);
  return packet.slice(start, next < 0 ? undefined : next);
};
const subsection = (number) => {
  const start = packet.indexOf(`\n### ${number} `);
  if (start < 0) return '';
  const rest = packet.slice(start + 1);
  const end = rest.search(/\n##+ /);
  return end < 0 ? rest : rest.slice(0, end);
};
const tableRows = (text) =>
  text
    .split('\n')
    .filter((line) => line.startsWith('|') && !/^\|[\s:|-]+\|$/.test(line))
    .slice(1)
    .map((line) =>
      line
        .slice(1, -1)
        .split('|')
        .map((cell) => cell.trim())
    );
const orderedRow = (number) =>
  packet.split('\n').find((line) => line.startsWith(`| ${number} |`)) ?? '';

const docsSendingOpenFacts = () =>
  markdownUnder('docs').filter(
    (path) => path !== PACKET_PATH && read(path).includes('Each goes to the launch packet')
  );

test('LP-1 every numbered open fact sent to the packet is cited as path#number', () => {
  const sources = docsSendingOpenFacts();
  assert.ok(sources.length >= 5, `found only ${sources.length} sources`);
  const missing = [];
  for (const path of sources) {
    const text = read(path);
    const open = text.slice(text.indexOf('Each goes to the launch packet'));
    const end = open.search(/\n## /);
    const block = end < 0 ? open : open.slice(0, end);
    const numbers = [...block.matchAll(/^(\d+)\. /gm)].map((match) => match[1]);
    assert.ok(numbers.length > 0, `${path} has no numbered open fact`);
    for (const number of numbers) {
      if (!new RegExp(`\`${path}#${number}\``).test(packet)) missing.push(`${path}#${number}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('LP-2 every other document that sends a line to the packet is cited', () => {
  const sends = /launch[- ]packet (step|line|item)/i;
  const sources = markdownUnder('docs').filter(
    (path) => path !== PACKET_PATH && sends.test(read(path))
  );
  assert.ok(sources.length >= 4, `found only ${sources.length} sources`);
  assert.deepEqual(
    sources.filter((path) => !packet.includes(path)),
    []
  );
});

test('LP-3 every ratified payment action is carried under its decision id', () => {
  const payments = lines(RECORD_PATH).filter(
    (line) => line.startsWith('- [ ]') && line.includes('[PAYMENT]')
  );
  assert.ok(payments.length >= 8, `found only ${payments.length} payment lines`);
  const ids = payments.map((line) => /\(\[([A-Z0-9-]+)\]\(#/.exec(line)?.[1]);
  assert.ok(ids.every(Boolean), 'a payment line carries no decision id');
  assert.deepEqual(
    [...new Set(ids)].filter((id) => !packet.includes(id)),
    []
  );
});

test('LP-4 every number of the recorded cost figure set is shown', () => {
  const heading = lines(RECORD_PATH).findIndex((line) => line === '### Cost figures (J-C20)');
  assert.ok(heading >= 0, 'the figure set heading moved');
  const figureSet = lines(RECORD_PATH)[heading + 2];
  const numbers = [...figureSet.matchAll(/\d+(?:-\d+)?/g)].map((match) => match[0]);
  assert.ok(numbers.length >= 10, `found only ${numbers.length} figures`);
  const shown = new Set([...subsection('6.3').matchAll(/\d+(?:-\d+)?/g)].map((match) => match[0]));
  assert.deepEqual(
    numbers.filter((number) => !shown.has(number)),
    []
  );
});

/** The first status line of a receipt or draft, or undefined when it has none. */
const statusLine = (path) =>
  lines(path).find((line) =>
    /^(> \*\*)?Status:.*(SIGNED|ACCEPTED BY THE OWNER)|^DRAFT — NOT SIGNED/.test(line)
  );
const isSigned = (status) => /^Status: (SIGNED|ACCEPTED BY THE OWNER)/.test(status);

test('LP-5 every receipt and signature document is listed with its own state', () => {
  // Direct files only: the per-cell drafts in subfolders are summarised in one sentence.
  const documents = ['docs/product/receipts', DECISIONS]
    .flatMap((dir) =>
      markdownUnder(dir).filter((path) => !path.slice(dir.length + 1).includes('/'))
    )
    .filter((path) => statusLine(path) !== undefined);
  assert.ok(documents.length >= 25, `found only ${documents.length} documents`);
  const rows = tableRows(subsection('6.4'));
  const wrong = [];
  for (const path of documents) {
    const row = rows.find((cells) => cells[0] === `\`${path}\``);
    const state = isSigned(statusLine(path)) ? 'Signed' : 'Not signed';
    if (!row) wrong.push(`${path}: not listed`);
    else if (row[1] !== state) wrong.push(`${path}: says ${row[1]}, its status is ${state}`);
  }
  for (const [cell] of rows) {
    const path = cell.replaceAll('`', '');
    if (!existsSync(join(ROOT, path))) wrong.push(`${path}: listed but absent`);
  }
  assert.deepEqual(wrong, []);
});

test('LP-6 every purchase cost is cited or says it is not established', () => {
  const rows = tableRows(subsection('6.2'));
  assert.ok(rows.length >= 6, `found only ${rows.length} purchase rows`);
  const wrong = [];
  for (const [id, what, cost, source] of rows) {
    const citations = [...(source ?? '').matchAll(/`([^`:]+):(\d+)`/g)];
    if (citations.length === 0) wrong.push(`${id} ${what}: no citation`);
    let cited = '';
    for (const [, path, number] of citations) {
      const line = existsSync(join(ROOT, path)) ? lines(path)[Number(number) - 1] : undefined;
      if (line === undefined || line.trim() === '')
        wrong.push(`${id}: ${path}:${number} unresolved`);
      else cited += `${line}\n`;
    }
    const figures = (cost ?? '').match(/\d+(?:-\d+)?/g) ?? [];
    for (const figure of figures) {
      if (!new RegExp(`(?<![\\d.])${figure}(?!\\d)`).test(cited)) {
        wrong.push(`${id} ${what}: figure ${figure} is on no cited line`);
      }
    }
    if (figures.length === 0 && !/NOT ESTABLISHED|Do not buy|Not bought/.test(cost ?? '')) {
      wrong.push(`${id} ${what}: cost "${cost}" is neither priced nor marked unknown`);
    }
  }
  assert.deepEqual(wrong, []);
});

test('LP-7 the earlier rows do not contradict a later record', () => {
  const problems = [];
  const actions = orderedRow(12);
  if (!actions.includes('USD 40')) problems.push('row 12 lacks the recorded USD 40 Actions budget');
  const spend = orderedRow(15);
  if (!spend.includes('USD 40') || !/auto-pause off/i.test(spend)) {
    problems.push('row 15 must give the USD 40 threshold with auto-pause off');
  }
  if (/turn on the pause|pause projects at 100%/i.test(spend)) {
    problems.push('row 15 still tells the owner to turn on auto-pause');
  }
  if (!orderedRow(32).includes('275-375')) {
    problems.push('row 32 lacks the recorded hardware token figure');
  }
  if (!/PROFILE-R1 is signed/i.test(orderedRow(33))) {
    problems.push('row 33 still asks for a signed PROFILE-R1');
  }
  const open = readdirSync(join(ROOT, DECISIONS))
    .filter((name) => /^(LB|OWNER)-[A-Z0-9-]+\.md$/.test(name))
    .filter((name) => /^\| *Status *\| *OPEN/m.test(read(`${DECISIONS}/${name}`)))
    .sort();
  const listed = [...orderedRow(37).matchAll(/`((?:LB|OWNER)-[A-Z0-9-]+\.md)`/g)]
    .map((match) => match[1])
    .sort();
  if (listed.join() !== open.join()) {
    problems.push(`row 37 lists ${listed.join()} but the OPEN headers are ${open.join()}`);
  }
  if (!packet.includes('OWNER-2026-11-27-A') || !packet.includes('OWNER-2026-11-19-A')) {
    problems.push('the later hosting and timing records are not stated');
  }
  assert.deepEqual(problems, []);
  assert.ok(section(6).length > 0, 'section 6 is absent');
});
