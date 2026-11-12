// US-14.6 / FR-009: never label a local green artifact as release-ready.
// Scenarios BP-BLUEPRINT-0028-R02-AC-001 and the server-side clauses of
// BP-NATIVE-SECURITY-AC-001 (no distribution metadata or local signal
// manufactures availability). Run: node --test scripts/check-release-label.US-14.6.test.mjs
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  CHANNEL_APPROVAL_CONTROLS,
  GUARDED_LABELS,
  RELEASE_REQUIRED_RECEIPTS,
  evaluateLabel,
  isSelfProducedEvidence,
  receiptPayload,
} from './check-release-label.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(HERE, 'check-release-label.mjs');
const FIXTURES = join(HERE, 'fixtures', 'release-label');
const fixture = (name) => JSON.parse(readFileSync(join(FIXTURES, name), 'utf8'));

const ARTIFACT = 'brightpath-android@0.0.0-local';
const DIGEST = `sha256:${'3f1c9a0d6b2e4f5a7c8d9e0f1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d'}`;
const NOW = Date.parse('2026-11-12T00:00:00Z');

function keySource(id, kinds) {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  return {
    privateKey,
    entry: { id, kinds, public_key_pem: publicKey.export({ type: 'spki', format: 'pem' }) },
  };
}

function signed(privateKey, receipt) {
  return { ...receipt, signature: sign(null, receiptPayload(receipt), privateKey).toString('base64') };
}

function receiptFor(kind, overrides = {}) {
  return {
    kind,
    source: 'release-authority',
    artifact_ref: ARTIFACT,
    artifact_digest: DIGEST,
    issuer: `${kind}-authority`,
    issued_at: '2026-11-01T00:00:00Z',
    expires_at: '2027-11-01T00:00:00Z',
    evidence_kind: 'external_receipt',
    evidence_ref: `https://receipts.example.invalid/${kind}/1`,
    scope: null,
    ...overrides,
  };
}

const authority = keySource('release-authority', [...RELEASE_REQUIRED_RECEIPTS, 'profile_approval']);
const SOURCES = { sources: [authority.entry] };

function fullReceipts(mutate = {}) {
  const receipts = {};
  for (const kind of RELEASE_REQUIRED_RECEIPTS) {
    receipts[kind] = signed(authority.privateKey, receiptFor(kind, mutate[kind] ?? {}));
  }
  return { artifact_ref: ARTIFACT, artifact_digest: DIGEST, receipts };
}

function approval(scope) {
  return signed(
    authority.privateKey,
    receiptFor('profile_approval', {
      scope: { profile_id: 'NATIVE_PILOT_V1', controls: [...CHANNEL_APPROVAL_CONTROLS], ...scope },
    }),
  );
}

const run = (args) => evaluateLabel({ artifactRef: ARTIFACT, now: NOW, sourcesDoc: SOURCES, ...args });

test('US-14.6 independent test: a build lacking every receipt is refused and each missing receipt is listed', () => {
  for (const label of GUARDED_LABELS) {
    const verdict = run({ label, receiptsDoc: fixture('receipts-none.json') });
    assert.equal(verdict.allowed, false, label);
    assert.deepEqual(verdict.missing_receipts, ['signing', 'domain', 'provider', 'legal', 'activation']);
    assert.ok(verdict.refusals.every((r) => r.reason === 'MISSING'));
  }
});

test('BP-BLUEPRINT-0028-R02-AC-001: with no receipt source configured every guarded label is refused, even for well-signed receipts', () => {
  for (const label of GUARDED_LABELS) {
    for (const sourcesDoc of [null, fixture('sources-empty.json')]) {
      const verdict = run({ label, receiptsDoc: fullReceipts(), sourcesDoc });
      assert.equal(verdict.allowed, false, `${label} with ${sourcesDoc ? 'empty' : 'no'} sources`);
      assert.ok(verdict.problems.includes('RECEIPT_SOURCE_UNCONFIGURED'));
      assert.deepEqual(verdict.missing_receipts, [...RELEASE_REQUIRED_RECEIPTS]);
      assert.ok(verdict.refusals.every((r) => r.reason === 'RECEIPT_SOURCE_UNCONFIGURED'));
    }
  }
});

test('FR-009: an architecture-table mention of a channel is not a receipt', () => {
  const verdict = run({ label: 'RELEASE_READY', receiptsDoc: fixture('receipts-architecture-mention.json') });
  assert.equal(verdict.allowed, false);
  assert.deepEqual(verdict.missing_receipts, [...RELEASE_REQUIRED_RECEIPTS]);
  assert.ok(verdict.refusals.every((r) => r.reason === 'NOT_A_RECEIPT'));
  // Signing the mention with a trusted key does not turn it into a receipt.
  const signedMention = fullReceipts({
    signing: { evidence_kind: 'architecture_table', evidence_ref: 'docs/architecture/MULTI_SURFACE_BLUEPRINT.md' },
  });
  const again = run({ label: 'RELEASE_READY', receiptsDoc: signedMention });
  assert.deepEqual(again.missing_receipts, ['signing']);
  assert.equal(again.refusals[0].reason, 'NOT_A_RECEIPT');
});

test('BP-BLUEPRINT-0028-R02-AC-001: a local green build, CI run or test pass is not a receipt', () => {
  const verdict = run({ label: 'PRODUCTION_COMPLETE', receiptsDoc: fixture('receipts-local-green.json') });
  assert.equal(verdict.allowed, false);
  assert.deepEqual(verdict.missing_receipts, [...RELEASE_REQUIRED_RECEIPTS]);
  assert.ok(verdict.refusals.every((r) => r.reason === 'NOT_A_RECEIPT'));
  for (const ref of ['ci:run/1', 'build:local', 'file:///x', './ok.txt', 'docs/release/NOTES.md', 'run.log', '']) {
    assert.equal(isSelfProducedEvidence({ evidence_kind: 'external_receipt', evidence_ref: ref }), true, ref);
  }
});

test('FR-009: placeholder signatures fail verification against a configured source', () => {
  const other = keySource('fixture-source', [...RELEASE_REQUIRED_RECEIPTS, 'profile_approval']);
  const verdict = run({
    label: 'RELEASE_READY',
    receiptsDoc: fixture('receipts-placeholder-signed.json'),
    sourcesDoc: { sources: [other.entry] },
  });
  assert.equal(verdict.allowed, false);
  assert.ok(verdict.refusals.every((r) => r.reason === 'BAD_SIGNATURE'));
});

test('positive control: five verified receipts for the exact artifact allow RELEASE_READY, PRODUCTION_COMPLETE and ENABLED', () => {
  for (const label of GUARDED_LABELS) {
    const verdict = run({ label, receiptsDoc: fullReceipts() });
    assert.equal(verdict.allowed, true, JSON.stringify(verdict));
    assert.deepEqual(verdict.missing_receipts, []);
  }
});

test('one absent receipt is named alone', () => {
  const doc = fullReceipts();
  delete doc.receipts.legal;
  const verdict = run({ label: 'RELEASE_READY', receiptsDoc: doc });
  assert.equal(verdict.allowed, false);
  assert.deepEqual(verdict.missing_receipts, ['legal']);
});

test('receipts for another artifact, digest, an expired or tampered receipt or an unauthorized source are refused', () => {
  const cases = [
    [{ activation: { artifact_ref: 'brightpath-ios@0.0.0-local' } }, 'activation', 'ARTIFACT_MISMATCH'],
    [{ domain: { artifact_digest: `sha256:${'0'.repeat(64)}` } }, 'domain', 'ARTIFACT_DIGEST_MISMATCH'],
    [{ provider: { expires_at: '2026-11-11T00:00:00Z' } }, 'provider', 'EXPIRED'],
    [{ signing: { issued_at: '2027-01-01T00:00:00Z' } }, 'signing', 'ISSUED_IN_FUTURE'],
    [{ legal: { source: 'unknown-source' } }, 'legal', 'UNKNOWN_SOURCE'],
  ];
  for (const [mutate, kind, reason] of cases) {
    const verdict = run({ label: 'RELEASE_READY', receiptsDoc: fullReceipts(mutate) });
    assert.equal(verdict.allowed, false, reason);
    assert.deepEqual(verdict.refusals, [{ receipt: kind, reason }]);
  }
  const tampered = fullReceipts();
  tampered.receipts.signing.evidence_ref = 'https://receipts.example.invalid/signing/2';
  assert.deepEqual(run({ label: 'RELEASE_READY', receiptsDoc: tampered }).refusals, [{ receipt: 'signing', reason: 'BAD_SIGNATURE' }]);

  const narrow = keySource('release-authority', ['signing']);
  const narrowDoc = { artifact_ref: ARTIFACT, artifact_digest: DIGEST, receipts: {} };
  for (const kind of RELEASE_REQUIRED_RECEIPTS) narrowDoc.receipts[kind] = signed(narrow.privateKey, receiptFor(kind));
  const verdict = run({ label: 'RELEASE_READY', receiptsDoc: narrowDoc, sourcesDoc: { sources: [narrow.entry] } });
  assert.deepEqual(verdict.missing_receipts, ['domain', 'provider', 'legal', 'activation']);
  assert.ok(verdict.refusals.every((r) => r.reason === 'SOURCE_NOT_AUTHORIZED_FOR_KIND'));
  assert.equal(run({ label: 'RELEASE_READY', receiptsDoc: { ...fullReceipts(), artifact_ref: 'other' } }).allowed, false);
});

test('FR-009: a per-channel label needs a verified profile approval for that exact platform, market and channel', () => {
  const channel = 'android:KE:play-production';
  const none = run({ label: 'RELEASE_READY', channel, receiptsDoc: fullReceipts() });
  assert.equal(none.allowed, false);
  assert.deepEqual(none.channel_refusals, [{ reason: 'PROFILE_APPROVAL_MISSING' }]);

  const otherMarket = { ...fullReceipts(), channel_approvals: [approval({ platform: 'android', market: 'UG', channel: 'play-production' })] };
  assert.equal(run({ label: 'RELEASE_READY', channel, receiptsDoc: otherMarket }).allowed, false);
  const otherPlatform = { ...fullReceipts(), channel_approvals: [approval({ platform: 'ios', market: 'KE', channel: 'play-production' })] };
  assert.equal(run({ label: 'RELEASE_READY', channel, receiptsDoc: otherPlatform }).allowed, false);

  const partial = {
    ...fullReceipts(),
    channel_approvals: [approval({ platform: 'android', market: 'KE', channel: 'play-production', controls: ['identity'] })],
  };
  const p = run({ label: 'RELEASE_READY', channel, receiptsDoc: partial });
  assert.equal(p.allowed, false);
  assert.deepEqual(p.channel_refusals, [
    { reason: 'PROFILE_CONTROLS_MISSING', controls: CHANNEL_APPROVAL_CONTROLS.filter((c) => c !== 'identity') },
  ]);

  const approved = { ...fullReceipts(), channel_approvals: [approval({ platform: 'android', market: 'KE', channel: 'play-production' })] };
  assert.equal(run({ label: 'RELEASE_READY', channel, receiptsDoc: approved }).allowed, true);
  // The Android approval never approves iOS.
  assert.equal(run({ label: 'RELEASE_READY', channel: 'ios:KE:app-store', receiptsDoc: approved }).allowed, false);
  // The fixture's placeholder-signed, partial approval is refused.
  const fx = run({ label: 'RELEASE_READY', channel, receiptsDoc: fixture('receipts-placeholder-signed.json') });
  assert.equal(fx.allowed, false);
  assert.ok(fx.channel_refusals.some((r) => r.reason === 'PROFILE_CONTROLS_MISSING'));
});

test('BP-NATIVE-SECURITY-AC-001 (server clause): distribution metadata or an unknown platform never manufactures availability', () => {
  for (const channel of ['windows:KE:store', 'macos:KE:store', 'android:KE', 'android::x', 'android:KE:play production']) {
    const verdict = run({ label: 'ENABLED', channel, receiptsDoc: fullReceipts() });
    assert.equal(verdict.allowed, false, channel);
  }
  const metadata = fullReceipts({ activation: { evidence_kind: 'distribution_metadata' } });
  assert.deepEqual(run({ label: 'ENABLED', receiptsDoc: metadata }).refusals, [{ receipt: 'activation', reason: 'NOT_A_RECEIPT' }]);
});

test('LOCAL_GREEN stays available without receipts; unknown labels and a missing artifact ref are refused', () => {
  assert.equal(run({ label: 'LOCAL_GREEN', receiptsDoc: fixture('receipts-none.json'), sourcesDoc: null }).allowed, true);
  assert.equal(run({ label: 'LOCAL_GREEN', channel: 'android:KE:play-production', receiptsDoc: fullReceipts(), sourcesDoc: null }).allowed, false);
  for (const label of ['RELEASE-READY', 'release_ready', 'PRODUCTION', '', undefined]) {
    assert.equal(run({ label, receiptsDoc: fullReceipts() }).allowed, false, String(label));
  }
  assert.equal(evaluateLabel({ artifactRef: '', label: 'LOCAL_GREEN', receiptsDoc: {} }).allowed, false);
});

test('CLI: refuses with exit 1 and names each missing receipt; unconfigured env refuses; usage errors exit 2', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bp-release-label-'));
  try {
    const env = { PATH: process.env.PATH };
    const refused = spawnSync(process.execPath, [SCRIPT, '--artifact', ARTIFACT, '--label', 'RELEASE_READY',
      '--receipts', join(FIXTURES, 'receipts-none.json'), '--now', '2026-11-12T00:00:00Z'], { encoding: 'utf8', env });
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, /missing receipts: signing, domain, provider, legal, activation/);
    assert.equal(JSON.parse(refused.stdout).allowed, false);

    const receiptsPath = join(dir, 'receipts.json');
    const sourcesPath = join(dir, 'sources.json');
    writeFileSync(receiptsPath, JSON.stringify(fullReceipts()));
    writeFileSync(sourcesPath, JSON.stringify(SOURCES));
    const args = [SCRIPT, '--artifact', ARTIFACT, '--label', 'PRODUCTION_COMPLETE', '--receipts', receiptsPath, '--now', '2026-11-12T00:00:00Z'];
    assert.equal(spawnSync(process.execPath, args, { encoding: 'utf8', env }).status, 1, 'no source configured');
    assert.equal(spawnSync(process.execPath, [...args, '--sources', sourcesPath], { encoding: 'utf8', env }).status, 0);
    assert.equal(
      spawnSync(process.execPath, args, { encoding: 'utf8', env: { ...env, BP_RELEASE_RECEIPT_SOURCES: sourcesPath } }).status,
      0,
    );
    assert.equal(spawnSync(process.execPath, [SCRIPT, '--label', 'RELEASE_READY'], { encoding: 'utf8', env }).status, 2);
    const badNow = [SCRIPT, '--artifact', ARTIFACT, '--label', 'RELEASE_READY', '--receipts', receiptsPath, '--now', 'yesterday'];
    assert.equal(spawnSync(process.execPath, badNow, { encoding: 'utf8', env }).status, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
