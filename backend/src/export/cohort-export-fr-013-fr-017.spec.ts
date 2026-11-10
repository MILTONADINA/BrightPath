import {
  retainedReportView,
  RETAINED_REPORT_PROFILE_APPROVED,
  type RetainedReportEnvelope,
} from './cohort-export-offline.helper';
import { CohortExportLifecycleService } from './cohort-export-lifecycle.service';
import { cohortExportCapability } from '../common/capabilities/api-cohort-export.capabilities';

const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ME = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const T = '11111111-1111-4111-8111-111111111111';

describe('FR-013 revoking a downloaded document stops future retrieval only', () => {
  function setup(state: string) {
    const row = {
      id: 'e1',
      organization_id: A,
      purpose: 'ADMINISTRATIVE_REPORT',
      catalogue_operation_id: 'c',
      state,
      failure_reason: null,
      completeness: 'COMPLETE',
      cohort_row_count: 1,
      truncation_evidence: null,
      as_of: new Date(),
      expires_at: null,
      state_changed_at: new Date(),
      official_document: false,
    };
    const tx = {
      export_jobs: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirstOrThrow: jest
          .fn()
          .mockResolvedValue({ ...row, state: 'REVOKED_FOR_FUTURE_ACCESS' }),
      },
      export_retrievals: {
        updateMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      export_jobs: { findFirst: jest.fn().mockResolvedValue(row) },
      $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) =>
        fn(tx),
      ),
    };
    const grants = {
      [cohortExportCapability('ADMINISTRATIVE_REPORT', 'REVOKE')]: ['admin'],
    };
    return {
      svc: new CohortExportLifecycleService(prisma as never, grants),
      tx,
    };
  }
  const actor = {
    tenantId: T,
    actorId: ME,
    roles: ['admin'],
    scope: { tenantWide: false, organizationIds: [A] },
  };

  it('FR-013: revoke sets REVOKED_FOR_FUTURE_ACCESS and revokes open grants', async () => {
    const { svc, tx } = setup('READY');
    const out = await svc.revoke(actor, 'e1');
    expect(out.state).toBe('REVOKED_FOR_FUTURE_ACCESS');
    expect(tx.export_retrievals.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: T,
          organization_id: A,
          revoked_at: null,
        }),
      }),
    );
  });

  it('FR-013: the audit records that delivered bytes were not recalled', async () => {
    const { svc, tx } = setup('READY');
    await svc.revoke(actor, 'e1');
    expect(tx.audit_logs.create.mock.calls[0][0].data.changes).toEqual({
      delivered_bytes_recalled: false,
    });
  });

  it('FR-013: revoking again is a replay, not a second effect', async () => {
    const { svc, tx } = setup('REVOKED_FOR_FUTURE_ACCESS');
    const out = await svc.revoke(actor, 'e1');
    expect(out.state).toBe('REVOKED_FOR_FUTURE_ACCESS');
    expect(tx.export_jobs.updateMany).not.toHaveBeenCalled();
  });
});

describe('FR-017 retained offline report', () => {
  const env: RetainedReportEnvelope = {
    export_id: 'e1',
    artifact_digest: 'd',
    as_of: '2026-11-10T08:00:00.000Z',
    expires_at: '2026-11-11T00:00:00.000Z',
    revoked_at: null,
    encrypted: true,
  };
  const now = new Date('2026-11-10T12:00:00Z');

  it('FR-017: no V1 profile approves retention, so the report is purged', () => {
    expect(RETAINED_REPORT_PROFILE_APPROVED).toBe(false);
    expect(retainedReportView(env, now)).toEqual({
      mode: 'PURGE',
      reason: 'PROFILE_NOT_APPROVED',
    });
  });

  it('FR-017: an approved report shows its as-of identity and never implies current data', () => {
    expect(retainedReportView(env, now, true)).toEqual({
      mode: 'VIEW',
      as_of_label: 'As of 2026-11-10T08:00:00.000Z',
      current_data: false,
    });
  });

  it('FR-017: it locks on expiry or revocation', () => {
    expect(
      retainedReportView(env, new Date('2026-11-12T00:00:00Z'), true),
    ).toEqual({
      mode: 'LOCKED',
      reason: 'EXPIRED',
    });
    expect(
      retainedReportView({ ...env, revoked_at: now.toISOString() }, now, true),
    ).toEqual({
      mode: 'LOCKED',
      reason: 'REVOKED',
    });
  });

  it('FR-017: an unencrypted retained copy is purged', () => {
    expect(retainedReportView({ ...env, encrypted: false }, now, true)).toEqual(
      {
        mode: 'PURGE',
        reason: 'UNENCRYPTED',
      },
    );
  });
});
