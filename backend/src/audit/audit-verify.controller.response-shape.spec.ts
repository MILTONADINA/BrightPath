import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  AUDIT_GENESIS_HASH,
  auditChainScope,
  auditManifestIntact,
  type AuditExportManifest,
} from '../common/graph-security-audit-policy-helper';
import { latestAuditCheckpoint, readChainHead } from './audit-chain.helper';
import { verifyAuditCohort } from './audit-export-stream.helper';
import { AuditVerifyController } from './audit-verify.controller';
import { AuditVerifyService } from './audit-verify.service';

/**
 * INV-CONTRACT-023: POST /audit-logs/verify publishes every verification the
 * service returns: the empty and cohort VERIFIED results, and the BROKEN
 * results built by the service itself (rollback, checkpoint mismatch,
 * manifest mismatch) or passed through from the cohort verifier.
 */
jest.mock('../common/graph-security-audit-policy-helper', () => ({
  ...jest.requireActual<object>('../common/graph-security-audit-policy-helper'),
  auditManifestIntact: jest.fn(),
}));
jest.mock('./audit-chain.helper', () => ({
  latestAuditCheckpoint: jest.fn(),
  readChainHead: jest.fn(),
  sealPendingAuditFacts: jest.fn(),
  writeAuditCheckpoint: jest.fn(),
}));
jest.mock('./audit-export-stream.helper', () => ({
  verifyAuditCohort: jest.fn(),
}));

const T = '10000000-0000-4000-8000-000000000001';
const checkpoint = {
  id: 'c0000000-0000-4000-8000-000000000001',
  chain_scope: auditChainScope(T),
  through_sequence: 5,
  head_hash: 'h5',
  created_at: '2026-11-01T00:00:00.000Z',
  signature: 'sig',
};
const manifest = {
  tenant_id: T,
  chain_scope: auditChainScope(T),
  window_start: '2026-10-01T00:00:00.000Z',
  window_end: '2026-11-01T00:00:00.000Z',
} as Partial<AuditExportManifest> as never;

describe('INV-CONTRACT-023 audit verification responses match the published DTO', () => {
  it('VERIFIED and every BROKEN variant carry only declared fields', async () => {
    const mirror = { get: jest.fn() };
    const service = new AuditVerifyService(
      {} as never,
      { verify: jest.fn(() => true) } as never,
      mirror as never,
      { recordRun: jest.fn(), recordBreak: jest.fn() } as never,
    );
    const head = jest.mocked(readChainHead);
    const latest = jest.mocked(latestAuditCheckpoint);
    const cohort = jest.mocked(verifyAuditCohort);
    jest.mocked(auditManifestIntact).mockReturnValue(true);

    head.mockResolvedValue({ lastSequence: 0, lastHash: AUDIT_GENESIS_HASH });
    latest.mockResolvedValue(null);
    const empty = await service.verifyLiveRange(T, 1, 100);

    head.mockResolvedValue({ lastSequence: 10, lastHash: 'h10' });
    cohort.mockResolvedValueOnce({
      status: 'VERIFIED',
      fact_count: 10,
      head_hash: 'h10',
    });
    const verified = await service.verifyLiveRange(T, 1, 100);
    cohort.mockResolvedValueOnce({
      status: 'BROKEN',
      break_class: 'MUTATION',
      sequence: 4,
      index: 3,
    });
    const mutated = await service.verifyLiveRange(T, 1, 100);

    head.mockResolvedValue({ lastSequence: 3, lastHash: 'h3' });
    latest.mockResolvedValue(checkpoint as never);
    mirror.get.mockResolvedValue(JSON.stringify(checkpoint));
    const rollback = await service.verifyLiveRange(T, 1, 100);
    mirror.get.mockResolvedValue(null);
    const mismatch = await service.verifyLiveRange(T, 1, 100);

    jest.mocked(auditManifestIntact).mockReturnValue(false);
    const tampered = await service.verifyManifest(T, manifest);

    const statuses = [empty, verified, mutated, rollback, mismatch, tampered];
    expect(statuses.map((r) => r.status)).toEqual([
      'VERIFIED',
      'VERIFIED',
      'BROKEN',
      'BROKEN',
      'BROKEN',
      'BROKEN',
    ]);
    const mismatches = statuses.flatMap((body) =>
      routeResponseMismatches(AuditVerifyController, 'verify', body),
    );
    expect(mismatches).toEqual([]);
  });
});
