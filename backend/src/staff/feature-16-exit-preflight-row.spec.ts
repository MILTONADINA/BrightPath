/**
 * Feature 16 FR-008 preflight: an exit transition whose access fence would be
 * refused for a lasting reason is refused BEFORE its fact, HR column or audit
 * row is written, so no recorded exit is left that every retry re-refuses.
 * Lasting reasons: no active employment (EXIT_EMPLOYMENT_REQUIRED), another
 * scheduled exit (EMPLOYMENT_EXIT_CONFLICT), the actor's rank ceiling.
 */
import { ForbiddenException } from '@nestjs/common';
import { EmploymentTransitionService } from './employment-transition.service';
import { CreateEmploymentTransitionDto } from './dto/employment-transition.dto';
import { authorizeStaffExit } from './staff-offboarding-authorization.helper';
import { noCanonicalGrants } from './no-canonical-grants.spec-helper';

jest.mock('./staff-offboarding-authorization.helper', () => ({
  ...jest.requireActual('./staff-offboarding-authorization.helper'),
  authorizeStaffExit: jest.fn(),
}));
const authorize = jest.mocked(authorizeStaffExit);

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const STAFF = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const LEAVER = '77777777-7777-4777-8777-777777777777';
const INTENT = '66666666-6666-4666-8666-666666666666';
const SCOPE = { tenantWide: true, organizationIds: [] };

const dto = () =>
  Object.assign(new CreateEmploymentTransitionDto(), {
    transition_type: 'resignation',
    intent_id: INTENT,
    effective_date: '2026-12-18',
    jurisdiction: 'KE',
    evidence_ref: 'hr-file-1',
    verified_intent: true,
  });

function build(
  opts: {
    userId?: string | null;
    employment?: unknown;
    otherScheduled?: unknown;
  } = {},
) {
  const tx = {
    staff: {
      findFirst: jest.fn().mockResolvedValue({
        id: STAFF,
        organization_id: ORG,
        contract_end_date: null,
        user_id: opts.userId === undefined ? LEAVER : opts.userId,
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    employment_transitions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }) => ({ id: 'fact-1', ...data })),
    },
    employment_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({ id: 'policy-1', rules: {} }),
    },
    hr_employments: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.employment === undefined ? { id: 'emp-1' } : opts.employment,
        ),
    },
    hr_exit_transitions: {
      findFirst: jest.fn(async ({ where }) =>
        where.state === 'scheduled' ? (opts.otherScheduled ?? null) : null,
      ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  noCanonicalGrants(tx);
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  const fence = { fromTransition: jest.fn().mockResolvedValue(null) };
  return {
    service: new EmploymentTransitionService(prisma, fence),
    tx,
    fence,
  };
}

function expectNothingWritten(w: ReturnType<typeof build>) {
  expect(w.tx.employment_transitions.create).not.toHaveBeenCalled();
  expect(w.tx.staff.updateMany).not.toHaveBeenCalled();
  expect(w.tx.audit_logs.create).not.toHaveBeenCalled();
  expect(w.fence.fromTransition).not.toHaveBeenCalled();
}

describe('feature 16 FR-008 exit fence preflight', () => {
  beforeEach(() => {
    authorize.mockReset();
    authorize.mockResolvedValue(SCOPE);
  });

  it('a login staff row with no active employment is refused before any write', async () => {
    const w = build({ employment: null });
    await expect(
      w.service.record(STAFF, TENANT, SCOPE, dto(), ACTOR),
    ).rejects.toThrow('no active employment relationship');
    expectNothingWritten(w);
  });

  it('another scheduled exit for the employment is refused before any write', async () => {
    const w = build({ otherScheduled: { id: 'exit-9' } });
    await expect(
      w.service.record(STAFF, TENANT, SCOPE, dto(), ACTOR),
    ).rejects.toThrow('An exit is already scheduled');
    expectNothingWritten(w);
    const where = w.tx.hr_exit_transitions.findFirst.mock.calls.find(
      ([a]) => a.where.state === 'scheduled',
    )?.[0].where;
    expect(where).toEqual({
      tenant_id: TENANT,
      organization_id: ORG,
      employment_id: 'emp-1',
      state: 'scheduled',
      intent_id: { not: INTENT },
    });
  });

  it('an actor below the rank ceiling is refused before any write', async () => {
    authorize.mockRejectedValueOnce(new ForbiddenException('rank ceiling'));
    const w = build();
    await expect(
      w.service.record(STAFF, TENANT, SCOPE, dto(), ACTOR),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expectNothingWritten(w);
    expect(authorize).toHaveBeenCalledWith(w.tx, TENANT, ACTOR, LEAVER, {
      id: STAFF,
      organization_id: ORG,
      contract_end_date: null,
      user_id: LEAVER,
    });
  });

  it('a fenceable exit records its fact and then drives the fence', async () => {
    const w = build();
    await w.service.record(STAFF, TENANT, SCOPE, dto(), ACTOR);
    expect(w.tx.employment_transitions.create).toHaveBeenCalledTimes(1);
    expect(w.fence.fromTransition).toHaveBeenCalledTimes(1);
  });

  it('a staff row with no login has nothing to fence, so no preflight lookup runs', async () => {
    const w = build({ userId: null, employment: null });
    await w.service.record(STAFF, TENANT, SCOPE, dto(), ACTOR);
    expect(authorize).not.toHaveBeenCalled();
    expect(w.tx.hr_employments.findFirst).not.toHaveBeenCalled();
    expect(w.tx.employment_transitions.create).toHaveBeenCalledTimes(1);
  });
});
