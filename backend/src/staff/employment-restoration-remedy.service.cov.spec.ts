import { Prisma } from '@prisma/client';
import { EmploymentRestorationRemedyService } from './employment-restoration-remedy.service';
import { ErrorCode } from '../common/errors/error-codes';

const TENANT = 'tenant-1';
const ORG = 'org-1';
const SCOPE = { tenantWide: true, organizationIds: [] } as never;
const FIXED = new Date('2026-11-12T10:00:00.000Z');
const dto = { intent_id: 'idem-test-1', reason: 'paid in full' } as never;
const remedy = {
  id: 'rem-1',
  restoration_id: 'res-1',
  kind: 'payroll',
  status: 'pending',
  reason: null,
  reconciled_by: null,
  reconciled_at: null,
  reconcile_intent_id: null,
};

function build() {
  const tx: any = {
    employment_restorations: {
      findFirst: jest
        .fn()
        .mockResolvedValue({
          id: 'res-1',
          appeal_id: 'ap-1',
          staff_id: 'staff-1',
          organization_id: ORG,
        }),
    },
    employment_appeals: {
      findFirst: jest.fn().mockResolvedValue({ decided_by: 'decider-1' }),
    },
    employment_restoration_remedies: {
      findFirst: jest.fn().mockResolvedValue(remedy),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return {
    service: new EmploymentRestorationRemedyService(prisma),
    tx,
    prisma,
  };
}

const run = (service: EmploymentRestorationRemedyService, actor = 'actor-1') =>
  service.reconcile('res-1', 'rem-1', TENANT, SCOPE, dto, actor);

describe('EmploymentRestorationRemedyService coverage', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(FIXED);
  });
  afterEach(() => jest.useRealTimers());

  it('reconciles a pending remedy once and audits the kind only', async () => {
    const { service, tx } = build();
    tx.employment_restoration_remedies.findFirst
      .mockResolvedValueOnce(remedy)
      .mockResolvedValueOnce(null);
    const out: any = await run(service);
    expect(out).toMatchObject({
      status: 'reconciled',
      reason: 'paid in full',
      reconciled_by: 'actor-1',
      reconciled_at: FIXED,
      requires_separate_grant: false,
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'employment.restoration.remedy_reconciled',
      changes: { remedy_kind: 'payroll' },
    });
  });

  it('refuses an unknown restoration, appeal or remedy with a uniform not-found', async () => {
    const a = build();
    a.tx.employment_restorations.findFirst.mockResolvedValue(null);
    await expect(run(a.service)).rejects.toThrow(
      'Restoration remedy not found',
    );
    const b = build();
    b.tx.employment_appeals.findFirst.mockResolvedValue(null);
    await expect(run(b.service)).rejects.toThrow(
      'Restoration remedy not found',
    );
    const c = build();
    c.tx.employment_restoration_remedies.findFirst.mockResolvedValue(null);
    await expect(run(c.service)).rejects.toThrow(
      'Restoration remedy not found',
    );
    expect(
      c.tx.employment_restoration_remedies.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('refuses the deciding actor of the appealed decision', async () => {
    const { service, tx } = build();
    await expect(run(service, 'decider-1')).rejects.toMatchObject({
      status: 403,
    });
    expect(
      tx.employment_restoration_remedies.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('replays an already reconciled remedy for the same intent', async () => {
    const { service, tx } = build();
    tx.employment_restoration_remedies.findFirst.mockResolvedValue({
      ...remedy,
      status: 'reconciled',
      reconcile_intent_id: 'idem-test-1',
      kind: 'access',
    });
    const out: any = await run(service);
    expect(out).toMatchObject({
      status: 'reconciled',
      requires_separate_grant: true,
    });
    expect(
      tx.employment_restoration_remedies.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('distinguishes an intent used for another remedy from an already reconciled remedy', async () => {
    const reused = build();
    reused.tx.employment_restoration_remedies.findFirst
      .mockResolvedValueOnce(remedy)
      .mockResolvedValueOnce({ id: 'rem-2' });
    await expect(run(reused.service)).rejects.toMatchObject({
      response: {
        code: ErrorCode.EMPLOYMENT_INTENT_CONFLICT,
        message: 'This intent id was already used for a different remedy',
      },
    });
    const done = build();
    done.tx.employment_restoration_remedies.findFirst
      .mockResolvedValueOnce({ ...remedy, status: 'reconciled' })
      .mockResolvedValueOnce(null);
    await expect(run(done.service)).rejects.toMatchObject({
      response: { message: 'This remedy was already reconciled' },
    });
  });

  it('refuses when the remedy was reconciled concurrently', async () => {
    const { service, tx } = build();
    tx.employment_restoration_remedies.findFirst
      .mockResolvedValueOnce(remedy)
      .mockResolvedValueOnce(null);
    tx.employment_restoration_remedies.updateMany.mockResolvedValue({
      count: 0,
    });
    await expect(run(service)).rejects.toMatchObject({
      response: { message: 'This remedy was reconciled concurrently' },
    });
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('maps a unique-constraint race to a conflict and rethrows other errors', async () => {
    const { service, prisma } = build();
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    await expect(run(service)).rejects.toMatchObject({
      response: { message: 'This reconciliation intent was already recorded' },
    });
    const boom = new Error('boom');
    prisma.$transaction.mockRejectedValueOnce(boom);
    await expect(run(service)).rejects.toBe(boom);
  });
});
