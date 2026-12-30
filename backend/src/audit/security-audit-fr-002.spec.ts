import {
  captureAuditCohort,
  AUDIT_EFFECTIVE_FACT_CAP,
} from './security-audit.helper';
import { readChainHead, sealPendingAuditFacts } from './audit-chain.helper';
import type { PrismaService } from '../prisma/prisma.service';

jest.mock('./audit-chain.helper', () => ({
  sealPendingAuditFacts: jest.fn().mockResolvedValue(0),
  readChainHead: jest.fn(),
}));

/**
 * FR-002: a stable cohort of (tenant, scope, window, captured upper
 * sequence). Facts after capture are excluded; a capped cohort or one with
 * unsealed facts in its window is PARTIAL with the declared total.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const checkpoint = {
  id: 'cp-1',
  chain_scope: TENANT,
  through_sequence: 10,
  head_hash: 'c'.repeat(64),
  created_at: '2026-11-10T00:00:00.000Z',
  signature: 's',
};
const request = {
  snapshotId: 'snap-1',
  tenantId: TENANT,
  organizationId: null,
  purpose: 'RETENTION',
  windowStart: new Date('2026-11-01T00:00:00Z'),
  windowEnd: new Date('2026-11-02T00:00:00Z'),
};

function prismaWith(first: number, last: number, unsealed: number) {
  const row = (s: number) => ({
    sequence: s,
    prev_hash: 'p'.repeat(64),
    event_hash: `${s}`.padStart(64, 'e'),
  });
  return {
    audit_logs: {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce(row(first))
        .mockResolvedValueOnce(row(last))
        .mockImplementation(({ where }: { where: { sequence: number } }) =>
          Promise.resolve(row(Number(where.sequence))),
        ),
      count: jest.fn().mockResolvedValue(unsealed),
    },
  };
}

describe('FR-002 stable snapshot cohort', () => {
  it('captures the upper sequence at the independently checkpointed head and is COMPLETE', async () => {
    (readChainHead as jest.Mock).mockResolvedValue({
      lastSequence: 12,
      lastHash: 'h',
    });
    const prisma = prismaWith(3, 9, 0);
    const cohort = await captureAuditCohort(
      prisma as unknown as PrismaService,
      request,
      checkpoint,
      () => 'sig',
    );
    // Sealing happens before the checkpoint (in the service), never inside capture.
    expect(sealPendingAuditFacts).not.toHaveBeenCalled();
    // Facts 11..12 were written after the checkpointed capture: excluded.
    expect(cohort.upperSequence).toBe(10);
    expect(cohort.manifest).toMatchObject({
      first_sequence: 3,
      last_sequence: 9,
      fact_count: 7,
      declared_total: 7,
      completeness: 'COMPLETE',
      upper_sequence: 10,
      tenant_id: TENANT,
    });
    for (const call of prisma.audit_logs.findFirst.mock.calls) {
      expect(call[0].where.tenant_id).toBe(TENANT);
    }
  });

  it('labels the cohort PARTIAL when authoritative facts in the window are not yet sealed', async () => {
    (readChainHead as jest.Mock).mockResolvedValue({
      lastSequence: 10,
      lastHash: 'h',
    });
    const cohort = await captureAuditCohort(
      prismaWith(1, 4, 2) as unknown as PrismaService,
      request,
      checkpoint,
      () => 'sig',
    );
    expect(cohort.declaredTotal).toBe(6);
    expect(cohort.manifest.completeness).toBe('PARTIAL');
  });

  it('caps the fact count at the byte- and fact-bounded limit and marks PARTIAL', async () => {
    const huge = AUDIT_EFFECTIVE_FACT_CAP + 10;
    (readChainHead as jest.Mock).mockResolvedValue({
      lastSequence: huge,
      lastHash: 'h',
    });
    const cohort = await captureAuditCohort(
      prismaWith(1, huge, 0) as unknown as PrismaService,
      request,
      { ...checkpoint, through_sequence: huge },
      () => 'sig',
    );
    expect(cohort.manifest.fact_count).toBe(AUDIT_EFFECTIVE_FACT_CAP);
    expect(cohort.manifest.last_sequence).toBe(AUDIT_EFFECTIVE_FACT_CAP);
    expect(cohort.manifest.declared_total).toBe(huge);
    expect(cohort.manifest.completeness).toBe('PARTIAL');
  });
});
