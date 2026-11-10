import {
  auditManifestIntact,
  buildAuditExportManifest,
  verifyAuditChain,
} from '../common/graph-security-audit-policy-helper';
import {
  TEST_TENANT,
  buildTestChain,
  testCheckpoint,
  testSign,
  testVerify,
} from '../common/graph-security-audit-test-chain.spec-helper';

/**
 * FR-004: the export carries a signed manifest (count, first and last
 * sequence, chain head hash, checkpoint reference) so insertion, deletion,
 * reorder, truncation and mutation are all detectable.
 */
describe('FR-004 integrity evidence in the manifest', () => {
  const chain = buildTestChain(4);
  const cp = testCheckpoint(chain);
  const manifest = buildAuditExportManifest(
    {
      snapshot_id: 'snap',
      chain_scope: TEST_TENANT,
      tenant_id: TEST_TENANT,
      organization_id: null,
      purpose: 'LEGAL_HOLD',
      window_start: '2026-11-01T00:00:00.000Z',
      window_end: '2026-11-02T00:00:00.000Z',
      upper_sequence: 4,
      policy_version: 'AUDIT-REDACTION-2026-11-10.v1',
      first_sequence: 1,
      last_sequence: 4,
      first_prev_hash: chain[0].prev_hash,
      head_hash: chain[3].event_hash,
      fact_count: 4,
      declared_total: 4,
      checkpoint: { id: cp.id, through_sequence: 4, head_hash: cp.head_hash },
      created_at: '2026-11-10T00:00:00.000Z',
    },
    testSign,
  );

  it('carries count, first/last sequence, head hash, checkpoint and signature', () => {
    expect(manifest).toMatchObject({
      fact_count: 4,
      first_sequence: 1,
      last_sequence: 4,
      head_hash: chain[3].event_hash,
      checkpoint: { id: 'cp-1', through_sequence: 4 },
      algorithm: 'sha256-canonical-json.v1',
    });
    expect(manifest.signature).toBe(testSign(manifest.digest));
    expect(auditManifestIntact(manifest, testVerify)).toBe(true);
  });

  it('detects a forged manifest head or count', () => {
    expect(auditManifestIntact({ ...manifest, head_hash: 'f'.repeat(64) }, testVerify)).toBe(false);
    const opts = {
      chainScope: TEST_TENANT,
      mode: 'ARTIFACT' as const,
      expectedFirstSequence: 1,
      expectedLastSequence: 4,
      expectedHeadHash: 'f'.repeat(64),
      verifySignature: testVerify,
    };
    expect(verifyAuditChain(chain, opts)).toMatchObject({ status: 'BROKEN', break_class: 'MANIFEST_MISMATCH' });
  });

  it('rejects a fact from another chain scope spliced into the artifact', () => {
    const foreign = buildTestChain(4, '22222222-2222-4222-8222-222222222222');
    const spliced = [chain[0], { ...foreign[1], prev_hash: chain[0].event_hash }, ...chain.slice(2)];
    expect(
      verifyAuditChain(spliced, { chainScope: TEST_TENANT, mode: 'ARTIFACT', expectedFirstSequence: 1, verifySignature: testVerify }),
    ).toMatchObject({ status: 'BROKEN', break_class: 'INSERTION', sequence: 2 });
  });
});
