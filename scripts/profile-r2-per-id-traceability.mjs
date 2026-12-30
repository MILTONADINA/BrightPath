#!/usr/bin/env node
// Spec clause: INV-VERIFY-212. Generates docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY.md,
// the per-ID/profile traceability PROFILE-R2 section 8 item 1 asks for, from the inputs that
// own each fact: the profile's list A, PRODUCT_REQUIREMENT_REGISTER.csv (live cell values and
// line numbers), docs/audit/RECLASS_COMPARISON_20261129.md (the 19 compared classifications)
// and the loaded release catalogue (operations per requirement). It records traceability only:
// it settles no register cell, decides no owner question and is not a durable receipt.
//
//   node scripts/profile-r2-per-id-traceability.mjs           # write the file
//   node scripts/profile-r2-per-id-traceability.mjs --check   # exit 1 if the committed file differs; writes nothing
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadCatalogueEntries } from './check-release-catalogue.mjs';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const INPUTS = {
  profile: 'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md',
  register: 'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
  comparison: 'docs/audit/RECLASS_COMPARISON_20261129.md',
  catalogue: 'backend/src/release-catalogue/release-catalogue.entries.ts',
};
export const OUTPUT = 'docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY.md';
const CONTROL = 'BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001';
const GLOBAL_AC = /^BP_GLOBAL_AC_(\d{3})$/;

/** RFC 4180 records, each with the 1-based physical line it starts on. */
export function parseCsv(text) {
  const records = [];
  let row = [];
  let field = '';
  let quoted = false;
  let line = 1;
  let start = 1;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
      else if (c === '"') quoted = false;
      else { if (c === '\n') line += 1; field += c; }
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') {
      row.push(field.replace(/\r$/, ''));
      records.push({ line: start, fields: row });
      row = []; field = ''; line += 1; start = line;
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); records.push({ line: start, fields: row }); }
  return records;
}

function fail(message) {
  throw new Error(`per-ID traceability: ${message}`);
}

/** requirement_id -> { line, profile, disposition, acceptance, cells: {AC-001: value, ...} } */
export function readRegister(text) {
  const [head, ...records] = parseCsv(text);
  const h = head.fields;
  const col = (name) => {
    const i = h.indexOf(name);
    if (i < 0) fail(`register header lacks ${name}`);
    return i;
  };
  const acCols = h.map((name, i) => [GLOBAL_AC.exec(name), i]).filter(([m]) => m);
  if (acCols.length !== 13) fail(`register has ${acCols.length} global AC columns, expected 13`);
  const out = new Map();
  for (const { line, fields } of records) {
    if (fields.length !== h.length) fail(`register line ${line} has ${fields.length} fields`);
    const id = fields[col('requirement_id')];
    if (out.has(id)) fail(`duplicate register id ${id}`);
    out.set(id, {
      line,
      profile: fields[col('profile_id')],
      disposition: fields[col('disposition')],
      acceptance: fields[col('acceptance_ids')],
      cells: Object.fromEntries(acCols.map(([m, i]) => [`BP-GLOBAL-AC-${m[1]}`, fields[i]])),
    });
  }
  return out;
}

/** [row number, requirement id] of the profile's list A table. */
export function readListA(text) {
  const start = text.indexOf('\n### A. ');
  const end = text.indexOf('\n### B. ', start);
  if (start < 0 || end < start) fail('profile list A section not found');
  const rows = [...text.slice(start, end).matchAll(/^\| (\d+) \| `(BP-[A-Z0-9-]+)` \|/gm)].map((m) => [Number(m[1]), m[2]]);
  const stated = /^### A\. Proposed ENABLED \((\d+)\)/m.exec(text.slice(start));
  if (!stated || Number(stated[1]) !== rows.length) fail(`list A states ${stated?.[1]} rows, table has ${rows.length}`);
  return rows;
}

/** The comparison's "Every cell, once" rows: { n, requirement, ac, a, b, verdict }. */
export function readComparison(text) {
  const rows = [...text.matchAll(/^\| (\d+) \| (Control|BP-[A-Z0-9-]+) \/ (BP-[A-Z0-9-]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$/gm)].map(
    (m) => ({
      n: Number(m[1]),
      requirement: m[2] === 'Control' ? CONTROL : m[2],
      ac: m[3],
      a: m[4].trim(),
      b: m[5].trim(),
      verdict: m[6].trim(),
    }),
  );
  if (rows.length !== 19 || rows.some((r, i) => r.n !== i + 1)) fail(`comparison table has ${rows.length} rows, expected 1..19`);
  return rows;
}

const sha = (text) => createHash('sha256').update(text).digest('hex');
const code = (s) => `\`${s}\``;
const list = (xs) => (xs.length ? xs.map(code).join(', ') : 'none');

/** Pure render over the four input texts and the loaded catalogue entries. */
export function render({ texts, entries }) {
  const register = readRegister(texts.register);
  const listA = readListA(texts.profile);
  const comparison = readComparison(texts.comparison);
  const byRequirement = new Map();
  const byAcceptance = new Map();
  for (const e of entries) {
    if (!byRequirement.has(e.requirement_id)) byRequirement.set(e.requirement_id, []);
    byRequirement.get(e.requirement_id).push(e.catalogue_operation_id);
    for (const ac of e.acceptance_ids ?? []) {
      if (!byAcceptance.has(ac)) byAcceptance.set(ac, []);
      byAcceptance.get(ac).push(e.catalogue_operation_id);
    }
  }
  const row = (id) => register.get(id) ?? fail(`${id} has no register row`);
  const out = [];
  const w = (s = '') => out.push(s);
  w('# PROFILE-R2 per-ID/profile traceability (generated)');
  w();
  w('Status: GENERATED TRACEABILITY — NOT SIGNED, NOT A RECEIPT');
  w();
  w('Generated by `node scripts/profile-r2-per-id-traceability.mjs`; `--check` fails when this file');
  w('differs from what its inputs derive (INV-VERIFY-212). Do not hand-edit. It records traceability');
  w('for PROFILE-R2 section 8 item 1 only: it settles no register cell, decides no owner question');
  w('(D1 to D3 stay open), supplies no evidence and is not a durable decision receipt. Every cell');
  w('value below is read from the register; a value changes only through the register\'s own');
  w('governed procedure. The hand-written draft `PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md` keeps');
  w('its evidence-owed list; this file supersedes its tables as the current per-ID view.');
  w();
  w('## Inputs');
  w();
  w('| Input | SHA-256 |');
  w('| --- | --- |');
  for (const key of ['profile', 'register', 'comparison', 'catalogue']) w(`| ${code(INPUTS[key])} | ${code(sha(texts[key]))} |`);
  w();
  w('## 1. The 19 compared classifications and their live register cells');
  w();
  w('Classification columns are the two blind records as the comparison table states them; the');
  w('register cell is the live canonical value. An own acceptance ID has no register cell.');
  w();
  w('| # | Requirement | Acceptance | A | B | Comparison | Register line | Live cell |');
  w('| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const c of comparison) {
    const r = row(c.requirement);
    const cell = Object.hasOwn(r.cells, c.ac) ? r.cells[c.ac] : 'no register cell (own acceptance text)';
    w(`| ${c.n} | ${code(c.requirement)} | ${code(c.ac)} | ${c.a} | ${c.b} | ${c.verdict} | ${r.line} | ${cell} |`);
  }
  const agreed = comparison.filter((c) => c.verdict === 'AGREE').length;
  const cells = comparison.filter((c) => Object.hasOwn(row(c.requirement).cells, c.ac));
  const pending = cells.filter((c) => row(c.requirement).cells[c.ac] === 'PENDING').length;
  w();
  w(`Counts: ${comparison.length} compared, ${agreed} AGREE, ${comparison.length - agreed} DISAGREE; ${cells.length} are register cells, of which ${pending} are PENDING.`);
  w();
  w('## 2. Every list A row of the profile');
  w();
  w('Operations are the loaded catalogue entries whose `requirement_id` is the row. Listing an');
  w('operation enables nothing; a signed manifest must admit it.');
  w();
  w('| List A | Requirement | Register line | Profile class | Disposition | Global AC cells (APPLIES / N/A / PENDING) | Catalogue operations |');
  w('| --- | --- | --- | --- | --- | --- | --- |');
  const tally = (r) => {
    const v = Object.values(r.cells);
    const applies = v.filter((x) => x === 'APPLIES').length;
    const pend = v.filter((x) => x === 'PENDING').length;
    return `${applies} / ${v.length - applies - pend} / ${pend}`;
  };
  let withOps = 0;
  for (const [n, id] of listA) {
    const r = row(id);
    const ops = (byRequirement.get(id) ?? []).slice().sort();
    if (ops.length) withOps += 1;
    w(`| ${n} | ${code(id)} | ${r.line} | ${r.profile} | ${r.disposition} | ${tally(r)} | ${list(ops)} |`);
  }
  w();
  w(`Counts: ${listA.length} list A rows; ${withOps} name at least one catalogue operation; ${listA.length - withOps} name none.`);
  w();
  w('## 3. The new control');
  w();
  const ctl = row(CONTROL);
  const ctlAcs = ctl.acceptance.split(/[;|\s]+/).filter((s) => /^BP-[A-Z0-9-]+-AC-\d+$/.test(s));
  w(`${code(CONTROL)} is register line ${ctl.line} (${ctl.profile}, ${ctl.disposition}); global AC cells ${tally(ctl)}.`);
  w(`Its operations by \`requirement_id\`: ${list((byRequirement.get(CONTROL) ?? []).slice().sort())}.`);
  for (const ac of ctlAcs) w(`Operations whose \`acceptance_ids\` carry ${code(ac)}: ${list((byAcceptance.get(ac) ?? []).slice().sort())}.`);
  w('Catalogue `acceptance_ids` alone are not admission bindings (PROFILE-R2 section 8 item 6).');
  w();
  return out.join('\n');
}

export function readInputs(root = ROOT, toolRoot = ROOT) {
  const texts = Object.fromEntries(Object.entries(INPUTS).map(([k, p]) => [k, readFileSync(join(root, p), 'utf8')]));
  return { texts, entries: loadCatalogueEntries(join(root, INPUTS.catalogue), toolRoot) };
}

/** CHECK OK when the committed output under `root` equals what its inputs derive; never writes. */
export function checkAt(root = ROOT, toolRoot = ROOT) {
  const text = render(readInputs(root, toolRoot));
  let committed = '';
  try {
    committed = readFileSync(join(root, OUTPUT), 'utf8');
  } catch {
    committed = '';
  }
  return committed === text ? 'CHECK OK' : `CHECK DRIFT ${OUTPUT}`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes('--check')) {
    const verdict = checkAt();
    console.log(verdict);
    process.exit(verdict === 'CHECK OK' ? 0 : 1);
  }
  writeFileSync(join(ROOT, OUTPUT), render(readInputs()));
  console.log(`wrote ${OUTPUT}`);
}
