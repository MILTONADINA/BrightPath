/**
 * Feature 16 FR-008, CTO ruling 2026-12-18: a retried exit transition is an
 * idempotent replay and returns the stored fact; only a genuinely conflicting
 * second request is 409.
 *
 * Unlike feature-16-exit-fence-row.spec.ts this row runs the REAL trigger, the
 * real scheduleStaffExit and the real scheduleExitIn replay comparison against
 * an in-memory hr_exit_transitions store, with two different `now` values.
 */
import { ConflictException } from '@nestjs/common';
import { EmploymentExitFenceTrigger } from './employment-exit-fence.helper';
import { scheduleExitIn } from './employment-relationships-exit.helper';
import { noCanonicalGrants } from './no-canonical-grants.spec-helper';

jest.mock('../auth/tenant-owner-continuity.guard', () => ({
  assertOwnerRemainsAfterUserRemoval: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../auth/session-tracking.helper', () => ({
  revokeAllUserSessions: jest.fn().mockResolvedValue({ count: 1 }),
}));
jest.mock('./staff-offboarding-authorization.helper', () => ({
  ...jest.requireActual('./staff-offboarding-authorization.helper'),
  authorizeStaffExit: jest
    .fn()
    .mockResolvedValue({ tenantWide: true, organizationIds: [] }),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const STAFF = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const LEAVER = '77777777-7777-4777-8777-777777777777';
const INTENT = '66666666-6666-4666-8666-666666666666';
const OTHER_TENANT = '99999999-9999-4999-8999-999999999999';
const scope = { tenantWide: true, organizationIds: [] };
const NOW_1 = new Date('2026-12-18T09:00:00.000Z');
const NOW_2 = new Date('2026-12-18T09:00:05.000Z');

type Row = Record<string, unknown> & { id: string; state: string };

/** Top-level primitive predicates only; nested scope objects are ignored. */
const matches = (row: Row, where: Record<string, unknown>) =>
  Object.entries(where).every(
    ([k, v]) => (v !== null && typeof v === 'object') || row[k] === v,
  );

function world() {
  const exits: Row[] = [];
  const tx = {
    hr_exit_transitions: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          exits.find((r) => matches(r, where)) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: `exit-${exits.length + 1}`, ...data } as Row;
        exits.push(row);
        return row;
      }),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          const hit = exits.filter((r) => matches(r, where));
          hit.forEach((r) => Object.assign(r, data));
          return { count: hit.length };
        },
      ),
    },
    hr_employment_versions: { findFirst: jest.fn().mockResolvedValue(null) },
    hr_employments: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'emp-1',
        staff_id: STAFF,
        organization_id: ORG,
        status: 'active',
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    staff: {
      findFirst: jest.fn().mockResolvedValue({
        id: STAFF,
        user_id: LEAVER,
        organization_id: ORG,
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    classes: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    dormitories: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    user_roles: {
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      count: jest.fn().mockResolvedValue(1),
    },
    profiles: { updateMany: jest.fn() },
    subject_assignments: {
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $queryRaw: jest.fn().mockResolvedValue([{ generation: BigInt(1) }]),
  };
  const prisma = {
    ...noCanonicalGrants(tx),
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const exitService = {
    schedule: jest.fn(
      (
        tenantId: string,
        s: typeof scope,
        employmentId: string,
        dto: { intent_id: string; effective_at: string; reason: string },
        actorId: string,
        now: Date,
      ) =>
        scheduleExitIn(
          tx as never,
          tenantId,
          s,
          employmentId,
          dto,
          actorId,
          now,
        ),
    ),
  };
  const supabase = {
    auth: {
      admin: { updateUserById: jest.fn().mockResolvedValue({ error: null }) },
    },
  };
  const trigger = new EmploymentExitFenceTrigger(
    prisma as never,
    supabase as never,
    exitService as never,
  );
  return { trigger, exits, tx };
}

const input = (over: Record<string, unknown> = {}) => ({
  tenantId: TENANT,
  actorUserId: ACTOR,
  staffId: STAFF,
  scope,
  intentId: INTENT,
  transitionType: 'resignation',
  effectiveDate: '2026-12-18',
  ...over,
});

describe('feature 16 exit replay row (FR-008, idempotent retry)', () => {
  beforeEach(() => jest.clearAllMocks());

  it.each(['2026-12-18', '2026-11-30'])(
    'feature 16 FR-008: a retried exit dated %s (today or earlier) replays the stored fact at a later now, never 409',
    async (effectiveDate) => {
      const w = world();
      const first = await w.trigger.fromTransition(
        input({ effectiveDate }),
        NOW_1,
      );
      const retry = await w.trigger.fromTransition(
        input({ effectiveDate }),
        NOW_2,
      );
      expect(first).toMatchObject({ state: 'effected', fenced: true });
      expect(retry).toEqual(first);
      expect(retry?.effective_at).toBe(NOW_1.toISOString());
      expect(w.exits).toHaveLength(1);
      expect(w.tx.hr_exit_transitions.create).toHaveBeenCalledTimes(1);
    },
  );

  it('feature 16 FR-008: a retried future-dated exit replays its scheduled start', async () => {
    const w = world();
    const first = await w.trigger.fromTransition(
      input({ effectiveDate: '2027-01-31' }),
      NOW_1,
    );
    const retry = await w.trigger.fromTransition(
      input({ effectiveDate: '2027-01-31' }),
      NOW_2,
    );
    expect(first).toMatchObject({
      state: 'scheduled',
      fenced: false,
      effective_at: '2027-01-31T00:00:00.000Z',
    });
    expect(retry).toEqual(first);
    expect(w.exits).toHaveLength(1);
  });

  it('feature 16 FR-008: an intent already used by a different exit (other reason) is still a genuine conflict (409)', async () => {
    const w = world();
    await w.trigger.fromTransition(input(), NOW_1);
    await expect(
      w.trigger.fromTransition(input({ transitionType: 'retirement' }), NOW_2),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(w.exits).toHaveLength(1);
  });

  it("feature 16 FR-008: another tenant's exit with the same intent id and reason never supplies this tenant's replayed instant", async () => {
    const w = world();
    // `@@unique([tenant_id, intent_id])` is per tenant: a foreign row may share
    // the client-chosen intent id. Its later instant must not delay this fence.
    w.exits.push({
      id: 'foreign-exit',
      tenant_id: OTHER_TENANT,
      intent_id: INTENT,
      reason: 'employment_transition.resignation',
      effective_at: new Date('2026-12-18T23:00:00.000Z'),
      state: 'scheduled',
    });
    const first = await w.trigger.fromTransition(input(), NOW_1);
    const retry = await w.trigger.fromTransition(input(), NOW_2);
    expect(first).toMatchObject({
      state: 'effected',
      fenced: true,
      effective_at: NOW_1.toISOString(),
    });
    expect(retry).toEqual(first);
    expect(w.exits.filter((r) => r.tenant_id === TENANT)).toHaveLength(1);
    expect(w.exits.find((r) => r.id === 'foreign-exit')).toMatchObject({
      tenant_id: OTHER_TENANT,
      state: 'scheduled',
    });
  });
});
