import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CounselingShareRecheckService,
  SHARE_RECHECK_BATCH,
} from './counseling-share-recheck.service';
import { withdrawSupportShares } from './counseling-support-plan.helper';

/**
 * FR-006 (BP-COUNSEL-SUPPORT-PLAN-001): a shared action MUST be withdrawn from a
 * recipient when consent or case assignment changes, without suppressing
 * necessary authorized safety action. Edge case: a support-plan share is
 * queued, then the teacher's assignment to the learner ends: the delayed effect
 * re-checks authority and is suppressed.
 */
const TENANT = '10000000-0000-4000-8000-0000000f0061';
const SCHOOL = '20000000-0000-4000-8000-0000000f0061';
const CASE_ID = '60000000-0000-4000-8000-0000000f0061';
const REFERRAL = '50000000-0000-4000-8000-0000000f0061';
const LEARNER = '40000000-0000-4000-8000-0000000f0061';
const COUNSELLOR = '30000000-0000-4000-8000-0000000f0061';
const TEACHER_STILL = '30000000-0000-4000-8000-0000000f0062';
const TEACHER_ENDED = '30000000-0000-4000-8000-0000000f0063';

type Row = Record<string, unknown>;

function share(id: string, recipient: string): Row {
  return {
    id,
    case_id: CASE_ID,
    shared_by: COUNSELLOR,
    recipient_principal_id: recipient,
  };
}

function world(shares: Row[], classTeachers: string[]) {
  const tx = {
    counseling_support_actions: {
      findMany: jest.fn().mockResolvedValue(shares),
      updateMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve({
          count: ((where.id as { in: string[] }) ?? { in: [] }).in.length,
        }),
      ),
    },
    counseling_cases: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: CASE_ID, referral_id: REFERRAL }]),
    },
    counseling_referrals: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: REFERRAL, learner_id: LEARNER }]),
    },
    staff: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve({ id: `staff-${String(where.user_id)}` }),
      ),
    },
    students: { findFirst: jest.fn() },
    student_enrollments: {
      findFirst: jest.fn(({ where }: { where: Row }) => {
        const section = where.class_sections as { class_teacher_id: string };
        const teacher = section.class_teacher_id.replace('staff-', '');
        return Promise.resolve(
          classTeachers.includes(teacher) ? { id: 'enrolment-1' } : null,
        );
      }),
    },
    counseling_safety_actions: {
      findMany: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  } as unknown as PrismaService;
  const audit = {
    logAwait: jest.fn().mockResolvedValue(undefined),
    log: jest.fn(),
  } as unknown as AuditService;
  const service = new CounselingShareRecheckService(prisma, audit);
  return { tx, audit, service };
}

describe('FR-006 BP-COUNSEL-SUPPORT-PLAN-001 a shared action is withdrawn when case assignment changes', () => {
  it('a queued share re-checks authority when the teacher’s class assignment to the learner ends and is withdrawn', async () => {
    const w = world(
      [share('share-ended', TEACHER_ENDED), share('share-kept', TEACHER_STILL)],
      [TEACHER_STILL],
    );
    const result = await w.service.recheckShares({
      tenantId: TENANT,
      organizationId: SCHOOL,
    });
    expect(result).toEqual({ examined: 2, withdrawn: 1, remaining: false });
    const update = w.tx.counseling_support_actions.updateMany.mock.calls[0][0];
    expect(update.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      case_id: CASE_ID,
      shared_by: COUNSELLOR,
      revoked_at: null,
      id: { in: ['share-ended'] },
    });
    expect(update.data.revoked_at).toBeInstanceOf(Date);
  });

  it('a recipient who still holds the class-teacher relationship keeps the share', async () => {
    const w = world([share('share-kept', TEACHER_STILL)], [TEACHER_STILL]);
    const result = await w.service.recheckShares({
      tenantId: TENANT,
      organizationId: SCHOOL,
    });
    expect(result.withdrawn).toBe(0);
    expect(w.tx.counseling_support_actions.updateMany).not.toHaveBeenCalled();
    expect(w.audit.logAwait).not.toHaveBeenCalled();
  });

  it('without suppressing necessary authorized safety action: safety actions are never read or written', async () => {
    const w = world([share('share-ended', TEACHER_ENDED)], []);
    await w.service.recheckShares({ tenantId: TENANT, organizationId: SCHOOL });
    expect(w.tx.counseling_safety_actions.findMany).not.toHaveBeenCalled();
    expect(w.tx.counseling_safety_actions.updateMany).not.toHaveBeenCalled();
    expect(w.tx.counseling_safety_actions.create).not.toHaveBeenCalled();
  });

  it('every query predicates tenant_id and organization_id', async () => {
    const w = world([share('share-ended', TEACHER_ENDED)], []);
    await w.service.recheckShares({
      tenantId: TENANT,
      organizationId: SCHOOL,
      caseId: CASE_ID,
    });
    for (const mock of [
      w.tx.counseling_support_actions.findMany,
      w.tx.counseling_cases.findMany,
      w.tx.counseling_referrals.findMany,
      w.tx.counseling_support_actions.updateMany,
    ]) {
      expect(mock.mock.calls[0][0].where).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
    }
    expect(
      w.tx.counseling_support_actions.findMany.mock.calls[0][0],
    ).toMatchObject({
      where: { case_id: CASE_ID, revoked_at: null },
      take: SHARE_RECHECK_BATCH + 1,
    });
  });

  it('a share whose case or learner is not resolvable in the school fails closed and is withdrawn', async () => {
    const w = world([share('share-orphan', TEACHER_STILL)], [TEACHER_STILL]);
    w.tx.counseling_referrals.findMany.mockResolvedValue([]);
    const result = await w.service.recheckShares({
      tenantId: TENANT,
      organizationId: SCHOOL,
    });
    expect(result.withdrawn).toBe(1);
  });

  it('the withdrawal and its minimized audit fact commit in one transaction', async () => {
    const w = world([share('share-ended', TEACHER_ENDED)], []);
    await w.service.recheckShares({ tenantId: TENANT, organizationId: SCHOOL });
    const [fact, opts] = (w.audit.logAwait as jest.Mock).mock.calls[0];
    expect(opts).toHaveProperty('tx');
    expect(fact).toMatchObject({
      tenantId: TENANT,
      userId: null,
      action: 'UPDATE',
      resourceType: 'CounselingSupportAction',
    });
    expect(fact.changes).toEqual({
      withdrawn: 1,
      category: 'support_plan',
      scope: 'support_action.share_withdrawn',
      purpose: 'assignment_change.recheck',
    });
  });

  it('a batch larger than the bound reports remaining shares', async () => {
    const many = Array.from({ length: SHARE_RECHECK_BATCH + 1 }, (_, i) =>
      share(`share-${i}`, TEACHER_STILL),
    );
    const w = world(many, [TEACHER_STILL]);
    const result = await w.service.recheckShares({
      tenantId: TENANT,
      organizationId: SCHOOL,
    });
    expect(result).toEqual({
      examined: SHARE_RECHECK_BATCH,
      withdrawn: 0,
      remaining: true,
    });
  });

  it('a reassignment withdrawal without a filter keeps its existing behaviour', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 2 });
    const at = new Date('2026-11-12T10:00:00.000Z');
    const count = await withdrawSupportShares(
      { counseling_support_actions: { updateMany } } as never,
      TENANT,
      CASE_ID,
      COUNSELLOR,
      at,
    );
    expect(count).toBe(2);
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        case_id: CASE_ID,
        shared_by: COUNSELLOR,
        revoked_at: null,
      },
      data: { revoked_at: at },
    });
  });
});
