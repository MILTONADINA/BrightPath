import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const adr = read('docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md');
const policy = read('docs/product/owner-decisions/OWNER-RELEASE-001.md');
const draft = read('docs/product/owner-decisions/ADR007_RECEIPT_DRAFT.md');
const historical = read('docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md');

const controlPlaneIds = [
  'backend:GET /api/v1/health',
  'backend:GET /api/v1/health/detailed',
  ...['admit-artifact', 'admit-profile', 'transition', 'exclude-selector',
    'change-cohort', 'fence', 'audit', 'revoke-key', 'recover', 'lookup']
    .map((name) => `control-plane:release-authority.${name}`),
];

function validateControlPlane(text) {
  const section = text.split('## Control-plane operation contract (proposed 2026-11-22)\n')[1]
    ?.split('\n## Context')[0];
  assert.ok(section, 'proposed control-plane section required');
  assert.match(section, /Status: Proposed; this section is not an owner receipt/);
  const rows = section.split('\n').filter((line) => line.startsWith('| `'));
  assert.deepEqual(rows.map((line) => line.split('`')[1]), controlPlaneIds);
  const original = text.replace(section, '');
  for (const row of rows) {
    const cells = row.split('|').slice(1, -1).map((cell) => cell.trim());
    assert.equal(cells.length, 6);
    assert.ok(cells.every(Boolean));
    assert.match(cells[4], /widening without owner authority/);
    const citation = cells[5].match(/^([AO]) §\d+: “([^”]+)”$/);
    assert.ok(citation, 'every row needs a verbatim source line');
    const source = citation[1] === 'A' ? original : policy;
    assert.ok(source.split('\n').some((line) => line.trim() === citation[2]),
      `source line must exist outside the proposed section: ${citation[2]}`);
  }
  assert.match(section, /Automation never re-enables and never widens\./);
  assert.match(section, /Automation may disable only under\s+the abort signals bound in the exact manifest/);
  assert.match(section, /An operator session alone never authorizes widening/);
  assert.match(section, /### Open for owner\/CTO decision/);
  assert.match(section, /Keep `CONTROL_PLANE_LIST_NOT_EXACT` for every omission, addition, duplicate or\s+reordering/);
  assert.match(section, /`CONTROL_PLANE_NOT_CATALOGUED` for every missing catalogue id/);
}

test('proposed control-plane table is closed, source-quoted and disable-only for automation', () => {
  validateControlPlane(adr);
  assert.throws(() => validateControlPlane(adr.replace('| `control-plane:release-authority.fence`', '| `control-plane:release-authority.grant`')));
  assert.throws(() => validateControlPlane(adr.replace('Automation never re-enables and never widens.', 'Automation may re-enable.')));
  assert.throws(() => validateControlPlane(adr.replace('Automation may disable only under', 'Automation may disable without bounds under')));
  assert.throws(() => validateControlPlane(adr.replace('A §2: “8. tenant-data-free liveness/readiness probes.”', 'A §2: “invented authority”')));
});

function classifications(text) {
  return [...text.matchAll(/^\| ([A-Z][A-Z0-9-]+) \| (OWNER-SIGNATURE|OWNER-ACT|CTO-ENGINEERING) \|/gm)];
}

function validateInventory(text) {
  const decisions = [...historical.matchAll(/^### ((?:LB-10-D10-\d+|ADR-007-A\d+|LB-10-ACCEPT))$/gm)]
    .map((match) => match[1]);
  const criteria = [...adr.matchAll(/^- \*\*(RELEASE-AUTH-AC-\d+) —/gm)].map((match) => match[1]);
  const expected = [...decisions, 'LB-06-F15', 'OWNER-RELEASE-001', ...criteria].sort();
  const actual = classifications(text).map((match) => match[1]).sort();
  assert.deepEqual(actual, expected, 'every decision must have exactly one classification');
  const ownerActs = ['LB-10-D10-2', 'LB-10-D10-3', 'LB-10-D10-8', 'LB-10-ACCEPT', 'RELEASE-AUTH-AC-012'];
  for (const id of ownerActs) {
    assert.equal(classifications(text).find((row) => row[1] === id)?.[2], 'OWNER-ACT');
  }
}

test('every ADR-007 decision ID has exactly one authority classification', () => {
  validateInventory(draft);
  const row = classifications(draft)[0][0];
  assert.throws(() => validateInventory(draft.replace(row, '')));
  assert.throws(() => validateInventory(`${draft}\n${row}`));
});

function validateUnsigned(text) {
  assert.match(text, /^Status: UNSIGNED DRAFT — NOT APPROVED$/m);
  for (const field of ['Signer', 'Signature', 'Signature date', 'Signed commit SHA', 'Receipt SHA-256']) {
    assert.match(text, new RegExp(`^${field}: PENDING$`, 'm'));
  }
  const withoutNegations = text.replace(/NOT APPROVED|not an approval|not completed acceptance claims|no signature, approval or deployment is asserted/gi, '');
  assert.doesNotMatch(withoutNegations, /\b(?:APPROVED|RATIFIED|ACCEPTED)\b|^(?:Status: )?SIGNED\s*$|(?:draft|receipt|TRUST-R[12]) (?:is |has been )(?:signed|approved|ratified)|approval (?:is |has been )?(?:granted|recorded)|activation (?:is )?authorized/im);
}

test('receipt draft cannot claim approval or a completed signature', () => {
  validateUnsigned(draft);
  assert.throws(() => validateUnsigned(`${draft}\nAPPROVED`));
  assert.throws(() => validateUnsigned(draft.replace('Signature: PENDING', 'Signature: owner')));
  assert.match(adr, /^- \*\*Status:\*\* Proposed\./m);
});

test('staging cannot satisfy RELEASE-AUTH-AC-012', () => {
  assert.match(adr, /no evidence produced under it is a production claim or\s+satisfies RELEASE-AUTH-AC-012/);
  assert.match(adr, /release-restricted runtime\s+that is offered a staging boot policy refuses to become ready/);
  assert.match(adr, /all owner decisions\s+at the top of this ADR have immutable decision receipts/);
  assert.match(policy, /Staging cannot satisfy RELEASE-AUTH-AC-012\./);
  assert.match(draft, /staging cannot satisfy RELEASE-AUTH-AC-012\./);
  assert.match(draft, /TRUST-R1 ratification is pending\./);
});

test('supersession is explicit, source-quoted and identical in both governing records', () => {
  const rows = (text) => text.split('\n').filter((line) => /^\| RC-[1-4] \|/.test(line));
  assert.equal(rows(adr).length, 4);
  assert.deepEqual(rows(adr), rows(policy));
  for (const row of rows(adr)) {
    const [ , id, quotes, replacement] = row.split('|');
    assert.match(replacement, /\S/);
    for (const quote of quotes.matchAll(/"([^"]+)"/g)) {
      assert.ok(historical.includes(quote[1]), `${id.trim()} must quote historical text verbatim`);
    }
    assert.ok(draft.includes(`| ${id.trim()} |`));
  }
  for (const text of [adr, policy, draft]) {
    assert.match(text, /CTO reconciliation rule.*2026-11-21/);
    assert.match(text, /TRUST-R1/);
  }
  assert.match(policy, /No agent session, CI job, worker or\s+automated process ever holds signing material or signs/);
  console.log('Superseded clauses: CI KMS build-attester; compensated/time-limited single-signer authority; admission dwell; mandatory out-of-band notices.');
});

const BOOT_RECEIPT_SCHEMA = 'brightpath.release-boot-installation-receipt.v1';
const bootReceiptFields = ['schema', 'boot_policy_digest', 'verifier_digest',
  'build_provenance_digest', 'target_key', 'root_key_id', 'owner_ref', 'issued_at',
  'anti_rollback_version'];
const BOOT_HEADING = '## Boot-installation receipt contract (proposed 2026-11-22)\n';

function validateBootReceipt(text) {
  const section = text.split(BOOT_HEADING)[1]?.split('\n## Consequences')[0];
  assert.ok(section, 'proposed boot-installation receipt section required');
  assert.match(section, /^Status: Proposed; nothing here is a receipt or installation\./m);
  assert.match(section, new RegExp(`^Schema id: \`${BOOT_RECEIPT_SCHEMA.replaceAll('.', '\\.')}\`\\.$`, 'm'));
  const rows = section.split('\n').filter((line) => line.startsWith('| `'));
  assert.deepEqual(rows.map((line) => line.split('`')[1]), bootReceiptFields);
  for (const row of rows) {
    const cells = row.split('|').slice(1, -1).map((cell) => cell.trim());
    assert.equal(cells.length, 4);
    assert.ok(cells.every(Boolean));
    assert.match(cells[3], /^\[[AO] [^:\]]+: “[^”]+”\]$/, 'every field cites a source line');
  }
  assert.match(section, /- BR-1 No automated signer: no agent session, CI job, worker or automated process holds signing material for this receipt or signs it\./);
  assert.match(section, /- BR-2 Single human signer: exactly one signature, by the owner, with a key of the root class \(`RECOVERY_ROOT`\), threshold exactly 1\./);
  assert.match(section, /More than one signature → `SIGNATURES_INVALID`/);
  assert.match(section, /### Open for owner decision\n/);
  assert.match(section, /OWNER_BOOT_RECEIPT_CONTRACT_UNSPECIFIED/);
  // Every rule cites a verbatim source line that exists outside this section.
  const original = text.replace(section, '');
  const rcCell = (id) => original.split('\n').find((line) => line.startsWith(`| ${id} |`))?.split('|')[3] ?? '';
  for (const rule of section.split('\n').filter((line) => /^- BR-\d+ /.test(line))) {
    const cites = [...rule.matchAll(/\[([AO]) ([^:\]]+): “([^”]+)”\]/g)];
    assert.ok(cites.length > 0, `rule needs a verbatim source line: ${rule.slice(0, 40)}`);
  }
  const all = [...section.matchAll(/\[([AO]) ([^:\]]+): “([^”]+)”\]/g)];
  assert.ok(all.length >= 30);
  for (const [, doc, locator, quote] of all) {
    if (/^RC-[1-4]$/.test(locator)) {
      assert.ok(doc === 'A' && rcCell(locator).includes(quote), `${locator} sentence must be verbatim: ${quote}`);
      continue;
    }
    const source = doc === 'A' ? original : policy;
    assert.ok(source.split('\n').some((line) => line.trim() === quote),
      `source line must exist outside the proposed section: ${quote}`);
  }
  const withoutNegations = section.replace(/nothing here is a receipt or installation|not a production claim|not an owner signature/gi, '');
  assert.doesNotMatch(withoutNegations, /\b(?:APPROVED|RATIFIED)\b|(?:receipt|boot policy|contract) (?:is |has been )(?:signed|approved|installed|ratified)\b/i);
}

test('proposed boot-installation receipt pins schema, fields and the single human signer', () => {
  validateBootReceipt(adr);
  assert.throws(() => validateBootReceipt(adr.replace(`Schema id: \`${BOOT_RECEIPT_SCHEMA}\``, 'Schema id: `brightpath.release-boot-receipt.v2`')));
  assert.throws(() => validateBootReceipt(adr.replace('| `anti_rollback_version` |', '| `expires_at` |')));
  assert.throws(() => validateBootReceipt(adr.replace(/\n\| `owner_ref` \|[^\n]*/, '')));
  assert.throws(() => validateBootReceipt(adr.replace('- BR-1 No automated signer: no agent session, CI job,', '- BR-1 Automated signer allowed: a CI job,')));
  assert.throws(() => validateBootReceipt(adr.replace('threshold exactly 1.', 'threshold 2.')));
  assert.throws(() => validateBootReceipt(adr.replace('[A RC-1: “No automated process holds signing material or signs.”]', '[A RC-1: “A CI process may sign.”]')));
  assert.throws(() => validateBootReceipt(adr.replace('[O §6: “ceremony; private material never passes through an engineering session, the”]', '[O §6: “invented authority”]')));
  assert.throws(() => validateBootReceipt(adr.replace('Status: Proposed; nothing here is a receipt or installation.', 'Status: APPROVED.')));
  assert.match(policy, /No agent session, CI job, worker or\s+automated process ever holds signing material or signs/);
  assert.match(policy, /The owner is the only signer\./);
});
