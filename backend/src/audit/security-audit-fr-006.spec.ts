import { AuditVerifyService } from './audit-verify.service';
import { verifyAuditCohort } from './audit-export-stream.helper';
import { latestAuditCheckpoint, readChainHead } from './audit-chain.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { AuditIntegrityAlertService } from './audit-integrity-alert.service';
import type { AuditCheckpointMirror } from './audit-checkpoint.port';
import {
  testSign,
  testVerify,
} from '../common/graph-security-audit-test-chain.spec-helper';

jest.mock('./audit-export-stream.helper', () => ({
  verifyAuditCohort: jest.fn(),
}));
jest.mock('./audit-chain.helper', () => ({
  latestAuditCheckpoint: jest.fn(),
  readChainHead: jest.fn(),
  sealPendingAuditFacts: jest.fn(),
  writeAuditCheckpoint: jest.fn(),
}));

/**
 * FR-006: verification works after a backup/restore of the live store using
 * the independently held checkpoint, reports the first break location and
 * class, records the run and never repairs anything.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const checkpoint = {
  id: 'cp-1',
  chain_scope: TENANT,
  through_sequence: 8,
  head_hash: 'c'.repeat(64),
  created_at: '2026-11-10T00:00:00.000Z',
  signature: 'sig-8',
};

function build(mirrorDoc: string | null) {
  const alerts = {
    recordRun: jest.fn().mockResolvedValue({}),
    recordBreak: jest.fn().mockResolvedValue({}),
  };
  const mirror: AuditCheckpointMirror = {
    put: jest.fn(),
    get: jest.fn().mockResolvedValue(mirrorDoc),
  };
  const prisma = {
    audit_logs: { updateMany: jest.fn(), deleteMany: jest.fn() },
  };
  const service = new AuditVerifyService(
    prisma as unknown as PrismaService,
    { keyRef: 'k', sign: testSign, verify: testVerify },
    mirror,
    alerts as unknown as AuditIntegrityAlertService,
  );
  return { service, alerts, prisma };
}

describe('FR-006 verification after restore', () => {
  beforeEach(() => {
    (latestAuditCheckpoint as jest.Mock).mockResolvedValue(checkpoint);
  });

  it('reports ROLLBACK when the restored store is behind the independent checkpoint', async () => {
    (readChainHead as jest.Mock).mockResolvedValue({
      lastSequence: 5,
      lastHash: 'h',
    });
    const { service, alerts, prisma } = build(JSON.stringify(checkpoint));
    const result = await service.verifyLiveRange(TENANT, 1, 100);
    expect(result).toEqual({
      status: 'BROKEN',
      break_class: 'ROLLBACK',
      sequence: 6,
      index: null,
    });
    expect(alerts.recordRun).toHaveBeenCalledWith(
      TENANT,
      'ON_DEMAND',
      { from: 1, through: 5 },
      result,
    );
    expect(prisma.audit_logs.updateMany).not.toHaveBeenCalled();
    expect(prisma.audit_logs.deleteMany).not.toHaveBeenCalled();
  });

  it('reports CHECKPOINT_INVALID when the primary copy disagrees with the mirrored one', async () => {
    (readChainHead as jest.Mock).mockResolvedValue({
      lastSequence: 8,
      lastHash: 'h',
    });
    const { service } = build(
      JSON.stringify({ ...checkpoint, head_hash: 'd'.repeat(64) }),
    );
    expect(await service.verifyLiveRange(TENANT, 1, 8)).toMatchObject({
      break_class: 'CHECKPOINT_INVALID',
    });
  });

  it('verifies the live range in LIVE mode and returns the first break unchanged', async () => {
    (readChainHead as jest.Mock).mockResolvedValue({
      lastSequence: 8,
      lastHash: 'h',
    });
    const first = {
      status: 'BROKEN',
      break_class: 'MUTATION',
      sequence: 3,
      index: 2,
    };
    (verifyAuditCohort as jest.Mock).mockResolvedValue(first);
    const { service } = build(JSON.stringify(checkpoint));
    expect(await service.verifyLiveRange(TENANT, 1, 8)).toBe(first);
    const call = (verifyAuditCohort as jest.Mock).mock.calls[0];
    expect(call[5]).toBe('LIVE');
    expect(call[3]).toMatchObject({ through_sequence: 8 });
  });
});
