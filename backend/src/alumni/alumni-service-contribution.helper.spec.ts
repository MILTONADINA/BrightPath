import { ErrorCode } from '../common/errors/error-codes';
import type { AlumniOecCapability } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  acceptServiceOffer,
  completeServiceOffer,
  scheduleServiceOffer,
} from './alumni-service-contribution.helper';

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const SCHEDULED_AT = new Date('2026-11-12T09:00:00Z');

const actor = (userId: string, ...caps: AlumniOecCapability[]) => ({
  tenantId: T,
  organizationId: ORG,
  userId,
  capabilities: new Set(caps),
});

const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return (error as { getResponse(): { code: string } }).getResponse().code;
  }
  throw new Error('expected a refusal');
};

function makeDeps() {
  const family = { id: 'fam-1', alumni_id: 'al-1', state: 'OFFERED' };
  const acceptances: Array<Record<string, unknown>> = [];
  const schedules: Array<Record<string, unknown>> = [];
  const prisma = {
    alumni_contribution_families: {
      findFirst: jest.fn(async () => ({ ...family })),
      updateMany: jest.fn(async ({ where, data }) => {
        if (where.state !== family.state) return { count: 0 };
        family.state = data.state;
        return { count: 1 };
      }),
    },
    alumni: { findFirst: jest.fn(async () => ({ student_id: 'stu-1' })) },
    alumni_identity_bindings: {
      // The offering alumnus is bound to principal "alumnus-principal".
      findFirst: jest.fn(async ({ where }) =>
        where.principal_id === 'alumnus-principal' ? { id: 'b-1' } : null,
      ),
    },
    alumni_service_acceptances: {
      findFirst: jest.fn(async ({ where }) =>
        where.intent_id ? null : (acceptances[0] ?? null),
      ),
      create: jest.fn(async ({ data }) => {
        const row = { id: 'acc-1', ...data };
        acceptances.push(row);
        return row;
      }),
    },
    alumni_service_schedules: {
      findFirst: jest.fn(async ({ where }) =>
        where.intent_id ? null : (schedules[0] ?? null),
      ),
      create: jest.fn(async ({ data }) => {
        const row = { id: 'sch-1', ...data };
        schedules.push(row);
        return row;
      }),
    },
    alumni_service_completion_evidence: {
      findFirst: jest.fn(async () => null),
      create: jest.fn(async ({ data }) => ({ id: 'ev-1', ...data })),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const audit = { logAwait: jest.fn(async () => undefined) };
  return { prisma, family, deps: { prisma, audit } as never };
}

describe('feature 48 non-financial contribution lifecycle', () => {
  it('FR-007 US-48.4 a conflicted or unauthorized actor cannot accept; a missed session stays incomplete', async () => {
    const { family, deps } = makeDeps();
    expect(
      await codeOf(
        acceptServiceOffer(
          deps,
          actor('alumnus-principal', 'alumni.contribution.accept'),
          'fam-1',
          { intent_id: 'intent-a1' },
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_CONTRIBUTION_ACTOR_CONFLICTED);
    expect(
      await codeOf(
        acceptServiceOffer(
          deps,
          actor('reviewer', 'alumni.contribution.schedule'),
          'fam-1',
          { intent_id: 'intent-a2' },
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);

    await expect(
      acceptServiceOffer(
        deps,
        actor('reviewer', 'alumni.contribution.accept'),
        'fam-1',
        { intent_id: 'intent-a3' },
      ),
    ).resolves.toEqual({ id: 'acc-1', state: 'ACCEPTED' });
    expect(family.state).toBe('OFFERED');

    await expect(
      scheduleServiceOffer(
        deps,
        actor('scheduler', 'alumni.contribution.schedule'),
        'fam-1',
        { intent_id: 'intent-s1', scheduled_at: SCHEDULED_AT.toISOString() },
      ),
    ).resolves.toEqual({ id: 'sch-1', state: 'SCHEDULED' });

    const missed = await completeServiceOffer(
      deps,
      actor('verifier', 'alumni.contribution.verify'),
      'fam-1',
      {
        intent_id: 'intent-c1',
        evidence_ref: 'attendance-sheet-7',
        outcome: 'MISSED',
      },
      new Date(SCHEDULED_AT.getTime() + 3_600_000),
    );
    expect(missed).toEqual({
      id: 'ev-1',
      state: 'SCHEDULED',
      indeterminate_age_seconds: 3600,
    });
    expect(family.state).toBe('SCHEDULED');
  });

  it('FR-007 only independently evidenced performance completes, and never by the offering alumnus', async () => {
    const { family, deps } = makeDeps();
    await acceptServiceOffer(
      deps,
      actor('reviewer', 'alumni.contribution.accept'),
      'fam-1',
      { intent_id: 'intent-a4' },
    );
    await scheduleServiceOffer(
      deps,
      actor('scheduler', 'alumni.contribution.schedule'),
      'fam-1',
      { intent_id: 'intent-s2', scheduled_at: SCHEDULED_AT.toISOString() },
    );
    expect(
      await codeOf(
        completeServiceOffer(
          deps,
          actor('alumnus-principal', 'alumni.contribution.verify'),
          'fam-1',
          {
            intent_id: 'intent-c2',
            evidence_ref: 'self',
            outcome: 'PERFORMED',
          },
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_CONTRIBUTION_ACTOR_CONFLICTED);
    const done = await completeServiceOffer(
      deps,
      actor('verifier', 'alumni.contribution.verify'),
      'fam-1',
      {
        intent_id: 'intent-c3',
        evidence_ref: 'mentor-log-3',
        outcome: 'PERFORMED',
      },
    );
    expect(done.state).toBe('COMPLETED_EVIDENCED');
    expect(family.state).toBe('COMPLETED_EVIDENCED');
  });

  it('FR-007 scheduling without an acceptance is refused', async () => {
    const { deps } = makeDeps();
    expect(
      await codeOf(
        scheduleServiceOffer(
          deps,
          actor('scheduler', 'alumni.contribution.schedule'),
          'fam-1',
          { intent_id: 'intent-s3', scheduled_at: SCHEDULED_AT.toISOString() },
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
  });
});

describe('feature 48 intent replay', () => {
  const scheduledAt = SCHEDULED_AT.toISOString();

  it('replays the same accept/schedule/complete intent without writing, and refuses a reused one', async () => {
    const { prisma, deps } = makeDeps();
    prisma.alumni_service_acceptances.findFirst.mockImplementation(
      async () => ({
        id: 'acc-9',
        contribution_family_id: 'fam-1',
        accepted_by: 'reviewer',
      }),
    );
    const acc = actor('reviewer', 'alumni.contribution.accept');
    await expect(
      acceptServiceOffer(deps, acc, 'fam-1', { intent_id: 'i' }),
    ).resolves.toEqual({ id: 'acc-9', state: 'ACCEPTED' });
    expect(
      await codeOf(acceptServiceOffer(deps, acc, 'fam-2', { intent_id: 'i' })),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
    expect(prisma.alumni_service_acceptances.create).not.toHaveBeenCalled();

    prisma.alumni_service_schedules.findFirst.mockImplementation(async () => ({
      id: 'sch-9',
      contribution_family_id: 'fam-1',
      scheduled_at: SCHEDULED_AT,
    }));
    const sch = actor('scheduler', 'alumni.contribution.schedule');
    await expect(
      scheduleServiceOffer(deps, sch, 'fam-1', {
        intent_id: 'j',
        scheduled_at: scheduledAt,
      }),
    ).resolves.toEqual({ id: 'sch-9', state: 'SCHEDULED' });
    expect(
      await codeOf(
        scheduleServiceOffer(deps, sch, 'fam-1', {
          intent_id: 'j',
          scheduled_at: '2027-01-01T00:00:00Z',
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
    expect(prisma.alumni_service_schedules.create).not.toHaveBeenCalled();

    const ver = actor('verifier', 'alumni.contribution.verify');
    prisma.alumni_service_completion_evidence.findFirst.mockImplementation(
      async () =>
        ({
          id: 'ev-9',
          contribution_family_id: 'fam-1',
          evidence_ref: 'e',
          outcome: 'PERFORMED',
        }) as never,
    );
    await expect(
      completeServiceOffer(deps, ver, 'fam-1', {
        intent_id: 'k',
        evidence_ref: 'e',
        outcome: 'PERFORMED',
      }),
    ).resolves.toEqual({
      id: 'ev-9',
      state: 'COMPLETED_EVIDENCED',
      indeterminate_age_seconds: null,
    });
    prisma.alumni_service_completion_evidence.findFirst.mockImplementation(
      async () =>
        ({
          id: 'ev-8',
          contribution_family_id: 'fam-1',
          evidence_ref: 'e',
          outcome: 'MISSED',
        }) as never,
    );
    await expect(
      completeServiceOffer(deps, ver, 'fam-1', {
        intent_id: 'k',
        evidence_ref: 'e',
        outcome: 'MISSED',
      }),
    ).resolves.toEqual({
      id: 'ev-8',
      state: 'SCHEDULED',
      indeterminate_age_seconds: null,
    });
    expect(
      await codeOf(
        completeServiceOffer(deps, ver, 'fam-1', {
          intent_id: 'k',
          evidence_ref: 'other',
          outcome: 'MISSED',
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
    expect(
      prisma.alumni_service_completion_evidence.create,
    ).not.toHaveBeenCalled();
  });

  it('refuses scheduling when the family moved concurrently', async () => {
    const { prisma, deps } = makeDeps();
    await acceptServiceOffer(
      deps,
      actor('reviewer', 'alumni.contribution.accept'),
      'fam-1',
      { intent_id: 'a' },
    );
    prisma.alumni_contribution_families.updateMany.mockResolvedValueOnce({
      count: 0,
    });
    expect(
      await codeOf(
        scheduleServiceOffer(
          deps,
          actor('s', 'alumni.contribution.schedule'),
          'fam-1',
          { intent_id: 'b', scheduled_at: scheduledAt },
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(prisma.alumni_service_schedules.create).not.toHaveBeenCalled();
  });
});

describe('feature 48 engagement scope and CAS edges', () => {
  it('an engagement family outside the actor scope is not found', async () => {
    const { prisma, deps } = makeDeps();
    prisma.alumni_contribution_families.findFirst.mockResolvedValue(
      null as never,
    );
    expect(
      await codeOf(
        acceptServiceOffer(
          deps,
          actor('reviewer', 'alumni.contribution.accept'),
          'fam-x',
          { intent_id: 'n1' },
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(prisma.alumni_contribution_families.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: T,
          leaf_organization_id: ORG,
          id: 'fam-x',
          family: 'engagement',
        }),
      }),
    );
  });

  it('an unknown offering alumnus is not treated as the actor (no conflict) and acceptance proceeds', async () => {
    const { prisma, deps } = makeDeps();
    prisma.alumni.findFirst.mockResolvedValue(null as never);
    await expect(
      acceptServiceOffer(
        deps,
        actor('alumnus-principal', 'alumni.contribution.accept'),
        'fam-1',
        { intent_id: 'n2' },
      ),
    ).resolves.toEqual({ id: 'acc-1', state: 'ACCEPTED' });
    expect(prisma.alumni_identity_bindings.findFirst).not.toHaveBeenCalled();
  });

  it('a lost state CAS while completing a performed session is a stale-version refusal', async () => {
    const { prisma, deps } = makeDeps();
    await acceptServiceOffer(
      deps,
      actor('reviewer', 'alumni.contribution.accept'),
      'fam-1',
      { intent_id: 'c-a' },
    );
    await scheduleServiceOffer(
      deps,
      actor('scheduler', 'alumni.contribution.schedule'),
      'fam-1',
      { intent_id: 'c-s', scheduled_at: SCHEDULED_AT.toISOString() },
    );
    prisma.alumni_contribution_families.updateMany.mockResolvedValueOnce({
      count: 0,
    } as never);
    expect(
      await codeOf(
        completeServiceOffer(
          deps,
          actor('verifier', 'alumni.contribution.verify'),
          'fam-1',
          { intent_id: 'c-c', evidence_ref: 'log', outcome: 'PERFORMED' },
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
  });
});
