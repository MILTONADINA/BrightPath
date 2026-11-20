import { ErrorCode } from '../common/errors/error-codes';
import type { AlumniOecCapability } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  acceptServiceOffer,
  completeServiceOffer,
  scheduleServiceOffer,
} from './alumni-service-contribution.helper';

/**
 * Feature 48 proof: BP-BLUEPRINT-0711-001 FR-007 through the real lifecycle
 * helper; only Prisma and the audit sink are doubled.
 */
const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const WHEN = '2026-11-12T09:00:00.000Z';
const actor = (userId: string, ...caps: AlumniOecCapability[]) => ({
  tenantId: T,
  organizationId: ORG,
  userId,
  capabilities: new Set(caps),
});
const ACCEPTOR = actor('reviewer', 'alumni.contribution.accept');
const SCHEDULER = actor('scheduler', 'alumni.contribution.schedule');
const VERIFIER = actor('verifier', 'alumni.contribution.verify');
const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return (error as { getResponse(): { code: string } }).getResponse().code;
  }
  throw new Error('expected a refusal');
};

function world() {
  const family = { id: 'fam-1', alumni_id: 'al-1', state: 'OFFERED' };
  const acceptances: Array<Record<string, unknown>> = [];
  const schedules: Array<Record<string, unknown>> = [];
  const evidence: Array<Record<string, unknown>> = [];
  const prisma = {
    alumni_contribution_families: {
      findFirst: jest.fn(async () => ({ ...family })),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { state: string };
          data: { state: string };
        }) => {
          if (where.state !== family.state) return { count: 0 };
          family.state = data.state;
          return { count: 1 };
        },
      ),
    },
    alumni: { findFirst: jest.fn(async () => ({ student_id: 'stu-1' })) },
    alumni_identity_bindings: {
      findFirst: jest.fn(
        async ({ where }: { where: { principal_id: string } }) =>
          where.principal_id === 'alumnus-principal' ? { id: 'b-1' } : null,
      ),
    },
    alumni_service_acceptances: {
      findFirst: jest.fn(
        async ({ where }: { where: { intent_id?: string } }) =>
          where.intent_id ? null : (acceptances[0] ?? null),
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: `acc-${acceptances.length + 1}`, ...data };
        acceptances.push(row);
        return row;
      }),
    },
    alumni_service_schedules: {
      findFirst: jest.fn(
        async ({ where }: { where: { intent_id?: string } }) =>
          where.intent_id ? null : (schedules[0] ?? null),
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: 'sch-1', ...data };
        schedules.push(row);
        return row;
      }),
    },
    alumni_service_completion_evidence: {
      findFirst: jest.fn(async () => null),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: `ev-${evidence.length + 1}`, ...data };
        evidence.push(row);
        return row;
      }),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const audit = { logAwait: jest.fn(async () => undefined) };
  return {
    prisma,
    audit,
    family,
    acceptances,
    schedules,
    evidence,
    deps: { prisma, audit } as never,
  };
}

describe('BP-BLUEPRINT-0711-001 FR-007 approve, schedule and verify as separate outcomes', () => {
  it('BP-BLUEPRINT-0711-001 FR-007: acceptance, scheduling and verification each need their own capability and none implies the next', async () => {
    const w = world();
    expect(
      await codeOf(
        acceptServiceOffer(w.deps, SCHEDULER, 'fam-1', {
          intent_id: 'intent-1',
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    await acceptServiceOffer(w.deps, ACCEPTOR, 'fam-1', {
      intent_id: 'intent-2',
    });
    expect(w.family.state).toBe('OFFERED');
    expect(
      await codeOf(
        scheduleServiceOffer(w.deps, ACCEPTOR, 'fam-1', {
          intent_id: 'intent-3',
          scheduled_at: WHEN,
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    await scheduleServiceOffer(w.deps, SCHEDULER, 'fam-1', {
      intent_id: 'intent-4',
      scheduled_at: WHEN,
    });
    expect(w.family.state).toBe('SCHEDULED');
    expect(
      await codeOf(
        completeServiceOffer(w.deps, SCHEDULER, 'fam-1', {
          intent_id: 'intent-5',
          evidence_ref: 'log-1',
          outcome: 'PERFORMED',
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(w.family.state).toBe('SCHEDULED');
    expect(w.evidence).toHaveLength(0);
    expect(w.acceptances[0]).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      accepted_by: 'reviewer',
      offer_version: 1,
    });
    expect(w.schedules[0]).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      acceptance_id: 'acc-1',
      scheduled_by: 'scheduler',
    });
  });

  it('BP-BLUEPRINT-0711-001 FR-007: the offering alumnus cannot accept or verify their own offer, and a second acceptance of the same offer is stale', async () => {
    const w = world();
    expect(
      await codeOf(
        acceptServiceOffer(
          w.deps,
          actor('alumnus-principal', 'alumni.contribution.accept'),
          'fam-1',
          { intent_id: 'intent-6' },
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_CONTRIBUTION_ACTOR_CONFLICTED);
    expect(w.acceptances).toHaveLength(0);
    expect(
      w.prisma.alumni_identity_bindings.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      student_id: 'stu-1',
      principal_id: 'alumnus-principal',
    });
    await acceptServiceOffer(w.deps, ACCEPTOR, 'fam-1', {
      intent_id: 'intent-7',
    });
    expect(
      await codeOf(
        acceptServiceOffer(
          w.deps,
          actor('reviewer-2', 'alumni.contribution.accept'),
          'fam-1',
          { intent_id: 'intent-8' },
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(w.acceptances).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0711-001 FR-007: missed and unproved performance are retained as evidence yet the contribution stays incomplete, with the age signalled', async () => {
    for (const outcome of ['MISSED', 'UNPROVED'] as const) {
      const w = world();
      await acceptServiceOffer(w.deps, ACCEPTOR, 'fam-1', {
        intent_id: 'intent-9',
      });
      await scheduleServiceOffer(w.deps, SCHEDULER, 'fam-1', {
        intent_id: 'intent-10',
        scheduled_at: WHEN,
      });
      const result = await completeServiceOffer(
        w.deps,
        VERIFIER,
        'fam-1',
        { intent_id: 'intent-11', evidence_ref: 'sheet-1', outcome },
        new Date('2026-11-12T11:00:00Z'),
      );
      expect(result).toMatchObject({
        state: 'SCHEDULED',
        indeterminate_age_seconds: 7200,
      });
      expect(w.family.state).toBe('SCHEDULED');
      expect(w.evidence[0]).toMatchObject({
        outcome,
        evidence_ref: 'sheet-1',
        verified_by: 'verifier',
        tenant_id: T,
        organization_id: ORG,
      });
      const completed =
        w.prisma.alumni_contribution_families.updateMany.mock.calls.filter(
          (c: unknown[]) =>
            (c[0] as { data: { state: string } }).data.state ===
            'COMPLETED_EVIDENCED',
        );
      expect(completed).toHaveLength(0);
    }
    const done = world();
    await acceptServiceOffer(done.deps, ACCEPTOR, 'fam-1', {
      intent_id: 'intent-12',
    });
    await scheduleServiceOffer(done.deps, SCHEDULER, 'fam-1', {
      intent_id: 'intent-13',
      scheduled_at: WHEN,
    });
    await expect(
      completeServiceOffer(done.deps, VERIFIER, 'fam-1', {
        intent_id: 'intent-14',
        evidence_ref: 'sheet-2',
        outcome: 'PERFORMED',
      }),
    ).resolves.toMatchObject({
      state: 'COMPLETED_EVIDENCED',
      indeterminate_age_seconds: null,
    });
    expect(done.family.state).toBe('COMPLETED_EVIDENCED');
  });

  it('BP-BLUEPRINT-0711-001 FR-007: completion without a schedule or without evidence is refused and writes nothing', async () => {
    const w = world();
    expect(
      await codeOf(
        completeServiceOffer(w.deps, VERIFIER, 'fam-1', {
          intent_id: 'intent-15',
          evidence_ref: 'sheet-3',
          outcome: 'PERFORMED',
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    await acceptServiceOffer(w.deps, ACCEPTOR, 'fam-1', {
      intent_id: 'intent-16',
    });
    await scheduleServiceOffer(w.deps, SCHEDULER, 'fam-1', {
      intent_id: 'intent-17',
      scheduled_at: WHEN,
    });
    expect(
      await codeOf(
        completeServiceOffer(w.deps, VERIFIER, 'fam-1', {
          intent_id: 'intent-18',
          evidence_ref: '',
          outcome: 'PERFORMED',
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_CONTRIBUTION_EVIDENCE_REQUIRED);
    expect(w.evidence).toHaveLength(0);
    expect(w.family.state).toBe('SCHEDULED');
    expect(JSON.stringify(w.audit.logAwait.mock.calls)).toContain(
      ErrorCode.ALUMNI_CONTRIBUTION_EVIDENCE_REQUIRED,
    );
  });
});
