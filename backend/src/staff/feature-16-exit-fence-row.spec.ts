import { UnprocessableEntityException } from '@nestjs/common';
import { EmploymentTransitionService } from './employment-transition.service';
import {
  EmploymentExitFenceTrigger,
  exitInstantFor,
} from './employment-exit-fence.helper';
import { CreateEmploymentTransitionDto } from './dto/employment-transition.dto';
import { scheduleStaffExit } from './staff-offboarding.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

// The fence itself (grants, sessions and memberships ended in one serializable
// transaction at the boundary) is proven by staff-offboarding.helper.spec.ts
// and staff-offboarding.due-exits.spec.ts. This row proves the missing link:
// recording an exit transition now drives that fence.
jest.mock('./staff-offboarding.helper', () => ({
  scheduleStaffExit: jest.fn(),
}));
const schedule = scheduleStaffExit as jest.MockedFunction<
  typeof scheduleStaffExit
>;

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const STAFF = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const LEAVER = '77777777-7777-4777-8777-777777777777';
const INTENT = '66666666-6666-4666-8666-666666666666';
const SCOPE: ActorOrganizationScope = { tenantWide: true, organizationIds: [] };

function dto(over: Record<string, unknown> = {}) {
  return Object.assign(new CreateEmploymentTransitionDto(), {
    transition_type: 'resignation',
    intent_id: INTENT,
    effective_date: new Date().toISOString().slice(0, 10),
    jurisdiction: 'KE',
    evidence_ref: 'hr-file-ref-1',
    verified_intent: true,
    ...over,
  });
}

function build(opts: { userId?: string | null; policy?: boolean } = {}) {
  const tx = {
    staff: {
      findFirst: jest.fn().mockResolvedValue({
        id: STAFF,
        organization_id: ORG,
        contract_end_date: null,
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    employment_transitions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'fact-1', ...data }),
        ),
    },
    employment_policy_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.policy === false ? null : { id: 'policy-1', rules: {} },
        ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
    staff: {
      findFirst: jest.fn().mockResolvedValue({
        user_id: opts.userId === undefined ? LEAVER : opts.userId,
      }),
    },
  };
  const supabase: any = { auth: { admin: {} } };
  const exitService: any = { schedule: jest.fn() };
  const trigger = new EmploymentExitFenceTrigger(prisma, supabase, exitService);
  return {
    service: new EmploymentTransitionService(prisma, trigger),
    prisma,
    supabase,
    exitService,
  };
}

describe('feature 16 exit fence row', () => {
  beforeEach(() => {
    schedule.mockReset();
    schedule.mockResolvedValue({
      transition_id: 'exit-1',
      employment_id: 'emp-1',
      staff_id: STAFF,
      state: 'effected',
      effective_at: new Date().toISOString(),
      fenced: true,
    });
  });

  it('feature 16 BP-EMPLOYMENT-EXIT-CUSTODY-001 FR-008 NOT_PROVEN (payslip access after the fence and the disabled future-date processor stay open): a recorded exit effective today fences the leaver now through the offboarding fence, a future exit is scheduled at its date, a staff row without a login has nothing to fence, and a refused exit fences nothing', async () => {
    const now = new Date();
    const today = build();
    await today.service.record(STAFF, TENANT, SCOPE, dto(), ACTOR);
    expect(schedule).toHaveBeenCalledTimes(1);
    const [deps, args] = schedule.mock.calls[0];
    expect(deps.prisma).toBe(today.prisma);
    expect(deps.supabase).toBe(today.supabase);
    expect(deps.exitService).toBe(today.exitService);
    expect(args).toMatchObject({
      tenantId: TENANT,
      actorUserId: ACTOR,
      staffId: STAFF,
      scope: SCOPE,
      request: {
        intentId: INTENT,
        reason: 'employment_transition.resignation',
      },
    });
    // Effective today: the fence instant is "now", so it is due and applied.
    const instant = new Date(args.request.effectiveAt).getTime();
    expect(instant).toBeGreaterThanOrEqual(now.getTime() - 1000);
    expect(instant).toBeLessThanOrEqual(Date.now() + 1000);

    schedule.mockClear();
    const future = build();
    await future.service.record(
      STAFF,
      TENANT,
      SCOPE,
      dto({ effective_date: '2099-01-31', transition_type: 'retirement' }),
      ACTOR,
    );
    expect(schedule.mock.calls[0][1].request).toMatchObject({
      effectiveAt: '2099-01-31T00:00:00.000Z',
      reason: 'employment_transition.retirement',
    });
    expect(exitInstantFor('2099-01-31', now).toISOString()).toBe(
      '2099-01-31T00:00:00.000Z',
    );
    expect(exitInstantFor('2000-01-01', now)).toBe(now);

    schedule.mockClear();
    const noLogin = build({ userId: null });
    await noLogin.service.record(STAFF, TENANT, SCOPE, dto(), ACTOR);
    expect(schedule).not.toHaveBeenCalled();

    const refused = build({ policy: false });
    await expect(
      refused.service.record(STAFF, TENANT, SCOPE, dto(), ACTOR),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(schedule).not.toHaveBeenCalled();
  });

  it('feature 16 FR-008 propagates a fence refusal instead of reporting the exit as fenced', async () => {
    schedule.mockRejectedValueOnce(new Error('EXIT_EMPLOYMENT_REQUIRED'));
    const { service } = build();
    await expect(
      service.record(STAFF, TENANT, SCOPE, dto(), ACTOR),
    ).rejects.toThrow('EXIT_EMPLOYMENT_REQUIRED');
  });
});
