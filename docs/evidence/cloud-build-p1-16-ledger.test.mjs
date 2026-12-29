// P1#16: consistency of the V1 preflight row ledger in
// docs/architecture/PREFLIGHT_CHECKLIST.md with
// docs/evidence/cloud-build-p1-16-criteria-map.json and the cited lines.
// Rule: features/feature-12-department-acceptance.md, "V1 preflight row ledger".
//
// These tests check the ledger only. They prove NO checklist row, so every
// per-row title says NOT_PROVEN and carries no requirement id.
//
// The citations are pinned to the base commit named in the map. A later change
// to a cited line fails its row here: re-read the row, do not just re-point it.
//
// Run: node --test docs/evidence/cloud-build-p1-16-ledger.test.mjs

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  CHECKLIST_PATH,
  parseChecklist,
  splitRecordSection,
} from '../../scripts/check-v1-preflight-completion.mjs';
import {
  anchorProblems,
  CLASSIFICATION,
  classified,
  dated,
  json,
  read,
  receiptCounts,
  ROOT,
} from './cloud-build-p1-16-ledger-anchors.mjs';

const DISPOSITIONS = ['PASS', 'FAIL', 'PENDING', 'N/A'];
const CLOSERS = ['ENG', 'DOCKER', 'BROWSER', 'REVIEW', 'HOST', 'DEVICE', 'OWNER'];

const map = JSON.parse(read('docs/evidence/cloud-build-p1-16-criteria-map.json'));
const checklist = read(CHECKLIST_PATH);
const record = splitRecordSection(checklist) ?? '';

/** The ledger's table rows, in order. */
function parseLedger(text) {
  const start = text.indexOf('### V1 row ledger');
  if (start === -1) return [];
  return text
    .slice(start)
    .split('\n')
    .filter((line) => line.startsWith('| G'))
    .map((line) => {
      const cells = line.split('|').map((cell) => cell.trim());
      return {
        line,
        id: cells[1],
        disposition: cells[2],
        missing: cells[3],
        at: (cells[4] ?? '').replaceAll('`', ''),
        readAs: cells[5],
        closer: cells[6],
      };
    });
}

/** Every reason the ledger entry for one mapped item is not acceptable. */
function rowProblems(ledger, item, checklistLines) {
  const id = item.item.split('/')[1];
  const rows = ledger.filter((row) => row.id === id);
  if (rows.length !== 1) return [`${id}: ${rows.length} ledger entries, expected 1`];
  const [row] = rows;
  const problems = [];
  if (!DISPOSITIONS.includes(row.disposition)) {
    problems.push(`${id}: unknown disposition "${row.disposition}"`);
  }
  // No item in this map carries whole-row evidence or a signed exclusion.
  if (row.disposition === 'PASS') problems.push(`${id}: PASS without whole-row evidence`);
  if (row.disposition === 'N/A') problems.push(`${id}: N/A without a standing approval`);
  if (row.disposition !== item.disposition) {
    problems.push(`${id}: ledger says ${row.disposition}, map says ${item.disposition}`);
  }
  if (row.missing !== item.missing.text) problems.push(`${id}: missing text differs from the map`);
  if (!CLOSERS.includes(row.closer) || row.closer !== item.missing.closer) {
    problems.push(`${id}: closer "${row.closer}" is unknown or differs from the map`);
  }
  if (row.readAs !== item.missing.read_as) problems.push(`${id}: read-as differs from the map`);
  if (row.at !== item.missing.at) problems.push(`${id}: citation differs from the map`);
  const [file, number] = row.at.split(':');
  if (!file || !fs.existsSync(path.join(ROOT, file))) {
    problems.push(`${id}: cited file does not exist: ${file}`);
  } else if (!read(file).split('\n')[Number(number) - 1]?.includes(item.missing.contains)) {
    problems.push(`${id}: line ${number} of ${file} does not contain "${item.missing.contains}"`);
  }
  const codeLine = Number(item.code.split(':')[1]);
  if (checklistLines[codeLine - 1] !== row.line) {
    problems.push(`${id}: ${item.code} is not this ledger entry`);
  }
  return [...problems, ...anchorProblems(row, item)];
}

const ledger = parseLedger(record);
const checklistLines = checklist.split('\n');

for (const item of map.items) {
  test(item.test.name, () => {
    assert.deepEqual(rowProblems(ledger, item, checklistLines), []);
  });
}

test('the ledger and the map list every checkbox row once, in source order', () => {
  const ids = parseChecklist(checklist).map((row) => row.id);
  assert.equal(ids.length, 58);
  assert.deepEqual(
    ledger.map((row) => row.id),
    ids
  );
  assert.deepEqual(
    map.items.map((item) => item.item.split('/')[1]),
    ids
  );
});

test('the ledger names the commit it was read at', () => {
  assert.ok(record.includes(`Read at dev \`${map.base.slice(0, 12)}\``));
});

test('NOT_PROVEN repair F10: earlier line citations into feature-12 still resolve', () => {
  const feature = read('features/feature-12-department-acceptance.md').split('\n');
  const note = read('docs/evidence/rowclose-12-acceptance-refs-20261128.md');
  const cited = [
    ...note.matchAll(/`features\/feature-12-department-acceptance\.md:(\d+)`[^\n]*?"([^"]+)"/g),
  ];
  assert.equal(cited.length, 5);
  const broken = cited
    .filter(([, line, quote]) => !feature[Number(line) - 1]?.includes(quote))
    .map(([, line]) => line);
  assert.deepEqual(broken, []);
});

const ledgerRow = (id) => ledger.find((row) => row.id === id);

/** Non-test portal files that import the generated provider client. */
function generatedClientImporters() {
  const source = path.join(ROOT, 'apps/portal/src');
  return fs
    .readdirSync(source, { recursive: true })
    .filter((file) => /\.tsx?$/.test(file) && !/(\.(test|spec)\.|^tests\/|__tests__)/.test(file))
    .filter((file) =>
      fs
        .readFileSync(path.join(source, file), 'utf8')
        .split('\n')
        .some(
          (line) =>
            !line.trim().startsWith('//') &&
            /(from\s+|import\(\s*)['"][^'"]*integrations\/supabase\/client['"]/.test(line)
        )
    );
}

test('NOT_PROVEN repair F2: row G3.1 does not call an unimported client a persisting session', () => {
  assert.deepEqual(generatedClientImporters(), []);
  const row = ledgerRow('G3.1');
  assert.doesNotMatch(row.missing, /persists/);
  assert.notEqual(row.at.split(':')[0], 'apps/portal/src/integrations/supabase/client.ts');
  assert.match(row.missing, /production-mode/);
  assert.match(row.missing, /cookie, CSRF and mixed-credential/);
});

test('NOT_PROVEN repair F3: the G5.2 counts separate unreviewed from reviewed units', () => {
  const count = receiptCounts();
  assert.equal(count.unreviewed + count.reviewed, count.residue);
  const split = `${count.unreviewed} are not yet reviewed and ${count.reviewed} were reviewed on 2026-12-18`;
  assert.equal(
    ledgerRow('G5.2').missing,
    `${count.residue} of ${count.units} portal save units have no receipt suite: ${split}.`
  );
  const note = json(
    'docs/evidence/cloud-build-p1-16-report.json'
  ).corrected_since_classification_38bdc9d133.find((line) => line.startsWith('G5.2'));
  assert.ok(note.includes(split), note);
});

test('NOT_PROVEN repair F4: G2.1 closes with engineering while bindings are unmapped', () => {
  const unmapped = read('backend/release-catalogue-unmapped.baseline').split('\n').filter(Boolean);
  assert.ok(unmapped.length > 0);
  const row = ledgerRow('G2.1');
  assert.ok(row.missing.startsWith(`${unmapped.length} route bindings are unmapped`), row.missing);
  assert.equal(row.closer, 'ENG');
});

test('NOT_PROVEN repair F5: a row naming engineering work first does not close with review', () => {
  for (const [id, work] of [
    ['G3.4', /census/],
    ['G3.6', /parser-differential/],
    ['G1.5', /fixtures not extended/],
  ]) {
    assert.match(classified.get(id).missing, work);
    assert.equal(ledgerRow(id).closer, 'ENG', id);
  }
  assert.match(ledgerRow('G1.5').missing, /fixtures are not extended/);
});

test('NOT_PROVEN repair F6: every owner-only row closes with the owner', () => {
  const wrong = ledger
    .filter((row) => classified.get(row.id).class === 'OWNER-ONLY' && row.closer !== 'OWNER')
    .map((row) => row.id);
  assert.deepEqual(wrong, []);
});

test('NOT_PROVEN repair F9: a row that reopens a recorded N/A says so where it does', () => {
  const silent = dated
    .filter(
      (entry) => entry.status === 'NOT APPLICABLE' && ledgerRow(entry.id).disposition !== 'N/A'
    )
    .filter(
      (entry) =>
        !ledgerRow(entry.id).missing.startsWith('The completion record above says NOT APPLICABLE')
    )
    .map((entry) => entry.id);
  assert.deepEqual(silent, []);
});

/** Problems for one row after ledger, map and checklist are all edited together. */
function forged(id, change) {
  const item = structuredClone(map.items.find((entry) => entry.item === `P1#16/${id}`));
  Object.assign(item.missing, change);
  const { text, at, read_as: readAs, closer } = item.missing;
  const line = `| ${id} | ${item.disposition} | ${text} | \`${at}\` | ${readAs} | ${closer} |`;
  const lines = [...checklistLines];
  lines[Number(item.code.split(':')[1]) - 1] = line;
  const rows = ledger.map((row) =>
    row.id === id ? { ...row, line, missing: text, at, readAs, closer } : row
  );
  return rowProblems(rows, item, lines);
}

test('NOT_PROVEN repair F7: false gap text edited into ledger and map together is refused', () => {
  const other = ledgerRow('G4.5').missing;
  for (const [id, text] of [
    ['G3.7', 'Nothing is missing.'],
    ['G3.7', 'Header capture at the real ingress and the HSTS domain are complete.'],
    ['G3.7', other],
    ['G2.1', '12 route bindings are unmapped; the mapped graph has no independent review.'],
  ]) {
    assert.notDeepEqual(forged(id, { text }), [], `${id} accepted: ${text}`);
  }
  const accepted = ledger.filter(
    (row) => forged(row.id, { text: 'Nothing is missing.' }).length === 0
  );
  assert.deepEqual(accepted, []);
});

test('NOT_PROVEN repair F7: a citation that shows nothing is refused', () => {
  for (const change of [
    { at: 'README.md:1', contains: '' },
    { at: 'README.md:1', contains: read('README.md').split('\n')[0] },
    { at: `${CLASSIFICATION}:77`, contains: '| G3.4 |' },
  ]) {
    assert.notDeepEqual(forged('G3.4', change), [], JSON.stringify(change));
  }
  const readme = { at: 'README.md:1', contains: read('README.md').split('\n')[0] };
  const accepted = ledger.filter((row) => forged(row.id, readme).length === 0);
  assert.deepEqual(accepted, []);
});

test('NOT_PROVEN repair F11: each row without a proof records a command and its last line', () => {
  const report = json('docs/evidence/cloud-build-p1-16-report.json');
  const recorded = report.not_done.filter((entry) => typeof entry === 'object');
  const unrecorded = map.items
    .filter((item) => item.existing_titles.with_row_label_and_requirement_id.length === 0)
    .map((item) => item.item.split('/')[1])
    .filter((id) => {
      const entry = recorded.find((candidate) => candidate.row === id);
      return !(entry?.command?.trim() && entry.last_line?.trim() && entry.why?.trim());
    });
  assert.deepEqual(unrecorded, []);
  // A recorded line that was read from a file must still be that line.
  for (const entry of recorded) {
    const [, line, file] = entry.command.match(/^sed -n (\d+)p (\S+)$/) ?? [];
    if (file)
      assert.equal(read(file).split('\n')[Number(line) - 1].trim(), entry.last_line, entry.row);
  }
});

test('NOT_PROVEN repair sweep: the builder report lists each row under its ledger closer', () => {
  const listed = json('docs/evidence/cloud-build-p1-16-report.json').items['P1#16']
    .missing_by_first_blocker;
  const expected = {};
  for (const item of map.items) {
    const id = item.item.split('/')[1];
    (expected[item.missing.closer] ??= []).push(`${id} ${item.missing.at}`);
  }
  assert.deepEqual(listed, expected);
});

test('NOT_PROVEN repair2 F1: the map lists counting titles that exist, and G2.5 and G5.2 have one', () => {
  const listed = map.items.flatMap((item) =>
    item.existing_titles.with_row_label_and_requirement_id.map((entry) => {
      const split = entry.indexOf(': ');
      return {
        row: item.item.split('/')[1],
        file: entry.slice(0, split),
        title: entry.slice(split + 2),
      };
    })
  );
  const stale = listed.filter(
    ({ row, file, title }) =>
      !title.includes(row) ||
      !/\b(BP|API)-[A-Z]/.test(title) ||
      title.includes('NOT_PROVEN') ||
      !read(file).includes(title)
  );
  assert.deepEqual(stale, []);
  const rows = new Set(listed.map((entry) => entry.row));
  assert.deepEqual(
    ['G2.5', 'G5.2'].filter((id) => !rows.has(id)),
    []
  );
  assert.doesNotMatch(ledgerRow('G2.5').missing, /mutation proof/);
});

test('NOT_PROVEN repair2 F1: the builder report counts the untitled rows as the map does', () => {
  const rowsWhere = (titled) =>
    map.items
      .filter(
        (item) => item.existing_titles.with_row_label_and_requirement_id.length > 0 === titled
      )
      .map((item) => item.item.split('/')[1]);
  const report = JSON.parse(read('docs/evidence/cloud-build-p1-16-report.json'));
  const line = report.not_done.find(
    (entry) => typeof entry === 'string' && /^\d+ rows have no test title/.test(entry)
  );
  assert.ok(line, 'the report states how many rows have no test title');
  assert.equal(Number(line.match(/^\d+/)[0]), rowsWhere(false).length);
  const named = line.slice(line.indexOf(';') + 1, line.indexOf(' have one'));
  assert.deepEqual(named.match(/G\d\.\d/g), rowsWhere(true));
});

test('a dropped, duplicated, promoted or mis-cited entry is refused', () => {
  const [item] = map.items;
  const [first, ...rest] = ledger;
  assert.ok(first, 'the ledger has no entry to mutate');
  const problems = (rows, mapped = item) => rowProblems(rows, mapped, checklistLines);
  assert.deepEqual(problems(ledger), []);
  assert.match(problems(rest).join(), /0 ledger entries/);
  assert.match(problems([first, first]).join(), /2 ledger entries/);
  for (const disposition of ['PASS', 'N/A', 'DONE']) {
    assert.notDeepEqual(problems([{ ...first, disposition }, ...rest]), []);
  }
  assert.match(problems([{ ...first, closer: 'NOBODY' }]).join(), /closer/);
  const moved = { ...item, missing: { ...item.missing, contains: 'no such text' } };
  assert.match(problems(ledger, moved).join(), /does not contain/);
});
