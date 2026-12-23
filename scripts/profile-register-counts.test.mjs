// Spec clause: INV-VERIFY-211. A count of register rows that the FIRST_SCHOOL_PORTAL_V1
// profile (and the PROFILE-R2 receipt that restates it) writes in prose MUST equal the
// count derived from PRODUCT_REQUIREMENT_REGISTER.csv. On 2026-12-13 the register gained
// a FULL_SCOPE_PROPOSAL_UNAPPROVED row (BP-IDENTITY-LOCKOUT-READ-001) and the profile kept
// saying "617 ... 612 stay disabled" (true: 618 and 613) until a rebind noticed it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PROFILE = 'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md';
const RECEIPT = 'docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md';
const REGISTER = 'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv';
const FULL = 'FULL_SCOPE_PROPOSAL_UNAPPROVED';
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/** RFC 4180 rows (quoted fields may hold commas, quotes and newlines). */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

/** requirement_id -> profile_id, refusing a malformed row or a duplicate id. */
export function registerProfiles(csvText) {
  const [header, ...rows] = parseCsv(csvText);
  const idCol = header.indexOf('requirement_id');
  const profileCol = header.indexOf('profile_id');
  assert.ok(idCol >= 0 && profileCol >= 0, 'register header lacks requirement_id/profile_id');
  const out = new Map();
  for (const row of rows) {
    assert.equal(row.length, header.length, `register row ${row[idCol]} has ${row.length} fields`);
    assert.ok(!out.has(row[idCol]), `duplicate register id ${row[idCol]}`);
    out.set(row[idCol], row[profileCol]);
  }
  return out;
}

/** list A rows: [row number, requirement id] from the profile's "### A." table. */
export function listA(profileText) {
  const start = profileText.indexOf('\n### A. ');
  const end = profileText.indexOf('\n### B. ', start);
  assert.ok(start >= 0 && end > start, 'profile list A section not found');
  return [...profileText.slice(start, end).matchAll(/^\| (\d+) \| `(BP-[A-Z0-9-]+)` \|/gm)].map((m) => [
    Number(m[1]),
    m[2],
  ]);
}

/** The counts the register and list A imply. */
export function derive(profileText, csvText) {
  const profiles = registerProfiles(csvText);
  const total = [...profiles.values()].filter((p) => p === FULL).length;
  const enabled = listA(profileText).filter(([, id]) => {
    assert.ok(profiles.has(id), `list A id ${id} has no register row`);
    return profiles.get(id) === FULL;
  });
  return { total, enabledRows: enabled.map(([n]) => n), disabled: total - enabled.length };
}

/** The numbers the profile sentence states. */
export function profileClaim(profileText) {
  const m = /The register holds (\d+)\s+`FULL_SCOPE_PROPOSAL_UNAPPROVED` rows; (\w+) of them are enabled here as list A\s+rows ([\d ,toand]+?), and the other (\d+) stay disabled\./.exec(
    profileText,
  );
  assert.ok(m, 'profile FULL_SCOPE count sentence not found');
  const rows = [];
  for (const part of m[3].split(/,|\band\b/).map((s) => s.trim()).filter(Boolean)) {
    const range = /^(\d+) to (\d+)$/.exec(part);
    if (range) for (let n = Number(range[1]); n <= Number(range[2]); n += 1) rows.push(n);
    else rows.push(Number(part));
  }
  return { total: Number(m[1]), enabledWord: m[2], enabledRows: rows, disabled: Number(m[4]) };
}

/** The numbers PROFILE-R2 section 3 restates. */
export function receiptClaim(receiptText) {
  const m = /The profile now says that (\d+) such rows exist, (\w+) are enabled and (\d+)\s+stay disabled[.;]/.exec(
    receiptText,
  );
  assert.ok(m, 'PROFILE-R2 section 3 count sentence not found');
  return { total: Number(m[1]), enabledWord: m[2], disabled: Number(m[3]) };
}

export function assertCounts(profileText, receiptText, csvText) {
  const truth = derive(profileText, csvText);
  const p = profileClaim(profileText);
  const r = receiptClaim(receiptText);
  assert.deepEqual(
    { total: p.total, enabled: p.enabledWord, rows: p.enabledRows, disabled: p.disabled },
    { total: truth.total, enabled: WORDS[truth.enabledRows.length], rows: truth.enabledRows, disabled: truth.disabled },
    'profile section 3 count sentence differs from the register',
  );
  assert.deepEqual(
    { total: r.total, enabled: r.enabledWord, disabled: r.disabled },
    { total: truth.total, enabled: WORDS[truth.enabledRows.length], disabled: truth.disabled },
    'PROFILE-R2 section 3 count sentence differs from the register',
  );
  return truth;
}

const read = (p) => readFileSync(join(root, p), 'utf8');

test('the profile and PROFILE-R2 count sentences equal the counts derived from the register', () => {
  const truth = assertCounts(read(PROFILE), read(RECEIPT), read(REGISTER));
  assert.ok(truth.total > 600, `implausible FULL_SCOPE total ${truth.total}`);
});

test('an appended FULL_SCOPE register row makes the unchanged sentences fail', () => {
  const csv = read(REGISTER);
  const last = parseCsv(csv).at(-1);
  const header = parseCsv(csv)[0];
  const extra = [...last];
  extra[header.indexOf('requirement_id')] = 'BP-TEST-COUNT-DRIFT-001';
  extra[header.indexOf('profile_id')] = FULL;
  const quoted = extra.map((f) => (/[",\n]/.test(f) ? `"${f.replace(/"/g, '""')}"` : f)).join(',');
  const grown = `${csv.replace(/\n?$/, '\n')}${quoted}\n`;
  assert.throws(() => assertCounts(read(PROFILE), read(RECEIPT), grown), /differs from the register/);
});

test('a hand-edited profile or receipt number, or a moved list A row, fails', () => {
  const profile = read(PROFILE);
  const receipt = read(RECEIPT);
  const csv = read(REGISTER);
  const { total, disabled } = derive(profile, csv);
  const badProfile = profile.replace(`the other ${disabled} stay disabled`, `the other ${disabled - 1} stay disabled`);
  assert.notEqual(badProfile, profile);
  assert.throws(() => assertCounts(badProfile, receipt, csv), /profile section 3 count sentence differs/);
  const badReceipt = receipt.replace(`now says that ${total} such rows`, `now says that ${total + 1} such rows`);
  assert.notEqual(badReceipt, receipt);
  assert.throws(() => assertCounts(profile, badReceipt, csv), /PROFILE-R2 section 3 count sentence differs/);
  // A list A FULL_SCOPE row renumbered (55 -> 54) no longer matches "rows 48 to 51 and 55".
  const moved = profile.replace('\n| 55 | `BP-ENROLMENT-BATCH-001` |', '\n| 54 | `BP-ENROLMENT-BATCH-001` |');
  assert.notEqual(moved, profile);
  assert.throws(() => assertCounts(moved, receipt, csv), /profile section 3 count sentence differs/);
});

test('a missing sentence, an unknown list A id or a malformed register row is refused, never read as zero', () => {
  const profile = read(PROFILE);
  const receipt = read(RECEIPT);
  const csv = read(REGISTER);
  assert.throws(() => assertCounts(profile.replace('The register holds', 'The register has'), receipt, csv), /sentence not found/);
  assert.throws(() => assertCounts(profile, receipt.replace('The profile now says that', 'It says'), csv), /sentence not found/);
  assert.throws(
    () => assertCounts(profile.replace('`BP-ENROLMENT-BATCH-001` |', '`BP-NO-SUCH-ROW-001` |'), receipt, csv),
    /has no register row/,
  );
  assert.throws(() => registerProfiles(`${csv.replace(/\n?$/, '\n')}x,y\n`), /has 2 fields/);
});
