import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import {
  APPROVAL_RECORD,
  firstStatus,
  gatherRegistry,
  main,
  verifyRepository,
} from './verify-session-custody-claims.mjs';

const SPEC_WITHOUT = '### INV-SEC-021 — Native transport trust\n\nbody\n';
const SPEC_WITH = `${SPEC_WITHOUT}\n### INV-SEC-022 — Native custody claims\n\nbody\n`;

function repo({ spec = SPEC_WITHOUT, adrs = {}, threatModels = {}, approval } = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'custody-claims-'));
  mkdirSync(path.join(root, 'docs/architecture/specs'), { recursive: true });
  mkdirSync(path.join(root, 'docs/architecture/ADR'), { recursive: true });
  // INV-VERIFY-010: the registry now fails closed on an absent evidence
  // directory instead of resolving a claim against no evidence at all, so every
  // fixture root declares both directories it expects to have been read.
  mkdirSync(path.join(root, 'docs/security/threat-models'), { recursive: true });
  writeFileSync(path.join(root, 'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md'), spec);
  for (const [name, body] of Object.entries(adrs)) {
    writeFileSync(path.join(root, 'docs/architecture/ADR', name), body);
  }
  for (const [name, body] of Object.entries(threatModels)) {
    writeFileSync(path.join(root, 'docs/security/threat-models', name), body);
  }
  if (approval !== undefined) {
    writeFileSync(path.join(root, APPROVAL_RECORD), typeof approval === 'string' ? approval : JSON.stringify(approval));
  }
  return root;
}

const approval = (overrides = {}) => ({
  status: 'approved',
  session_custody_adr: 'ADR-012',
  session_custody_adr_status: 'accepted',
  approved_by: 'Release Owner',
  approval_date: '2026-11-01',
  release_profile: 'native-v1',
  ...overrides,
});

const FULL_EVIDENCE = {
  spec: SPEC_WITH,
  adrs: { 'ADR-012-NATIVE-SESSION-CUSTODY.md': '# ADR-012\n\n- **Status:** Accepted\n- **Custody-Evidence:** INV-SEC-022\n' },
  threatModels: { 'TM-NATIVE-001.md': '# TM-NATIVE-001\n\n**Status:** Accepted\n' },
};

test('US-34.1 missing INV-SEC-022 evidence fails: an accepted approval record without clause, threat model or ADR is rejected', () => {
  const root = repo({ approval: approval() });
  try {
    const r = verifyRepository(root);
    assert.equal(r.ok, false);
    assert.equal(r.custodyAccepted, false);
    assert.deepEqual(r.rejected[0].missing, ['clause_absent', 'threat_model_absent', 'adr_absent']);
    assert.equal(main(['--root', root]), 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('FR-001 citing an accepted ADR is not enough while INV-SEC-022 has not landed', () => {
  const root = repo({ ...FULL_EVIDENCE, spec: SPEC_WITHOUT, approval: approval({ session_custody_threat_model: 'TM-NATIVE-001' }) });
  try {
    assert.deepEqual(verifyRepository(root).rejected[0].missing, ['clause_absent']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('FR-001 a proposed ADR file does not count as accepted evidence', () => {
  const root = repo({
    ...FULL_EVIDENCE,
    adrs: { 'ADR-012-NATIVE-SESSION-CUSTODY.md': '# ADR-012\n\n- **Status:** Proposed\n' },
    approval: approval({ session_custody_threat_model: 'TM-NATIVE-001' }),
  });
  try {
    assert.deepEqual(verifyRepository(root).rejected[0].missing, ['adr_absent']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('FR-001 a fully evidenced accepted claim passes and reports custodyAccepted', () => {
  const root = repo({ ...FULL_EVIDENCE, approval: approval({ session_custody_threat_model: 'TM-NATIVE-001' }) });
  try {
    const r = verifyRepository(root);
    assert.equal(r.ok, true);
    assert.equal(r.custodyAccepted, true);
    assert.equal(main(['--root', root]), 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('FR-001 the same design stated as a proposal passes as a proposal', () => {
  const root = repo({ approval: approval({ session_custody_adr_status: 'proposed' }) });
  try {
    const r = verifyRepository(root);
    assert.equal(r.ok, true);
    assert.equal(r.custodyAccepted, false);
    assert.equal(r.verdicts[0].kind, 'proposal');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('US-34.1 claim files: unknown status fails closed; omitted status is no claim; refresh-only ACCEPTED is rejected', () => {
  const root = repo();
  const claims = 'claims.json';
  writeFileSync(
    path.join(root, claims),
    JSON.stringify({
      custody_claims: [
        { source: 'trace-1', design: 'refresh-only-secure-adapter', status: 'PROPOSED' },
        { source: 'trace-2', design: 'refresh-only-secure-adapter' },
        { source: 'trace-3', design: 'refresh-only-secure-adapter', status: 'accepted' },
        { source: 'trace-4', design: 'refresh-only-secure-adapter', status: 'ACCEPTED', evidence_ids: ['ADR-012'] },
      ],
    }),
  );
  try {
    const r = verifyRepository(root, [claims]);
    assert.deepEqual(
      r.verdicts.map((v) => v.kind),
      ['proposal', 'no_claim', 'rejected', 'rejected'],
    );
    assert.equal(r.verdicts[2].reason, 'unknown_status');
    assert.equal(r.verdicts[3].reason, 'missing_evidence');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('US-34.1 an absent approval record is no claim; an unreadable or symlinked one fails closed', () => {
  const absent = repo();
  const broken = repo({ approval: '{not json' });
  const linked = repo();
  writeFileSync(path.join(linked, 'elsewhere.json'), JSON.stringify(approval()));
  symlinkSync(path.join(linked, 'elsewhere.json'), path.join(linked, APPROVAL_RECORD));
  try {
    assert.equal(main(['--root', absent]), 0);
    assert.equal(main(['--root', broken]), 1);
    assert.equal(main(['--root', linked]), 1);
  } finally {
    for (const r of [absent, broken, linked]) rmSync(r, { recursive: true, force: true });
  }
});

test('FR-001 registry reads landed clause headings and accepted ADR status forms', () => {
  assert.equal(firstStatus('# X\n\n## Status\n\nAccepted — 2026-09-04.\n'), 'Accepted — 2026-09-04.');
  assert.equal(firstStatus('# X\n- **Status:** Accepted; open blocker\n'), 'Accepted; open blocker');
  assert.equal(firstStatus('Status: proposed (2026-10-18).\n'), 'proposed (2026-10-18).');
  const root = repo({
    spec: `${SPEC_WITHOUT}\nmentions INV-SEC-022 in prose only\n`,
    adrs: {
      'ADR-001-A.md': '- **Status:** Accepted\n- **Custody-Evidence:** INV-SEC-022\n',
      'ADR-002-B.md': 'Status: proposed\nCustody-Evidence: INV-SEC-022\n',
      'ADR-003-C.md': '- **Status:** Accepted\n',
    },
  });
  try {
    const reg = gatherRegistry(root);
    assert.deepEqual(reg.landedClauseIds, ['INV-SEC-021']);
    assert.deepEqual(reg.acceptedAdrIds, ['ADR-001']);
    assert.deepEqual(reg.acceptedThreatModelIds, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('INV-SEC-022 an accepted ADR on another topic (no Custody-Evidence line) is not custody evidence', () => {
  const root = repo({
    ...FULL_EVIDENCE,
    adrs: { 'ADR-012-NATIVE-OFFLINE-STORE.md': '# ADR-012\n\n- **Status:** Accepted\n\nCites INV-SEC-022 in passing.\n' },
    approval: approval({ session_custody_threat_model: 'TM-NATIVE-001' }),
  });
  try {
    const r = verifyRepository(root);
    assert.equal(r.custodyAccepted, false);
    assert.equal(r.ok, false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// ADR-012 "Falsifiers and acceptance tests", F14: the verifier stays honest.
test('F14 INV-SEC-022 Proposed ADR is not custody evidence, even when it carries the Custody-Evidence marker', () => {
  const root = repo({
    ...FULL_EVIDENCE,
    adrs: {
      'ADR-012-NATIVE-SESSION-CUSTODY.md': '# ADR-012\n\n- **Status:** Proposed\n- **Custody-Evidence:** INV-SEC-022\n',
    },
    approval: approval({ session_custody_threat_model: 'TM-NATIVE-001' }),
  });
  try {
    const r = verifyRepository(root);
    assert.equal(r.ok, false);
    assert.equal(r.custodyAccepted, false);
    assert.deepEqual(r.rejected[0].missing, ['adr_absent']);
    assert.deepEqual(gatherRegistry(root).acceptedAdrIds, []);
    assert.equal(main(['--root', root]), 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('F14 INV-SEC-022 Accepted ADR without marker is not evidence, even under the custody ADR file name', () => {
  const root = repo({
    ...FULL_EVIDENCE,
    adrs: { 'ADR-012-NATIVE-SESSION-CUSTODY.md': '# ADR-012\n\n- **Status:** Accepted\n\nNative session custody.\n' },
    approval: approval({ session_custody_threat_model: 'TM-NATIVE-001' }),
  });
  try {
    const r = verifyRepository(root);
    assert.equal(r.ok, false);
    assert.equal(r.custodyAccepted, false);
    assert.deepEqual(r.rejected[0].missing, ['adr_absent']);
    assert.equal(main(['--root', root]), 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
