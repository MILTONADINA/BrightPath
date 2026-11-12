import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import {
  dispatchAccept,
  dispatchComplete,
  type ContributionRouteContext,
  type EngagementAggregateFacts,
  type EngagementPorts,
} from './alumni-contribution-engagement.helper';
import { transitionRequestDigest } from './alumni-contribution-engagement-write.helper';
import { canTransition } from './alumni-contribution-model-rules.helper';
import {
  ALUMNI_CONTRIBUTION_CAPABILITY_LIST,
  alumniContributionCapabilityGranted,
} from '../common/capabilities/alumni-contribution.capabilities';
import type {
  AlumniContributionAcceptRequestDto,
  AlumniContributionCompleteRequestDto,
} from './dto/alumni-contribution-engagement.dto';

// Spec: features/feature-44-alumni-contribution-model.md
// FR-001 (BP-BLUEPRINT-0695-001), FR-003 (BP-BLUEPRINT-0696-001),
// FR-007 (BP-BLUEPRINT-0698-001), US-44.1. Authored only; run by the integrator.

const TENANT = '00000000-0000-4000-8000-000000000001';
const ORG = '00000000-0000-4000-8000-0000000000a1';
const FAMILY = '33333333-3333-4333-8333-333333333333';
const AGGREGATE = '77777777-7777-4777-8777-777777777777';
const ALUMNUS = '11111111-1111-4111-8111-111111111111';
const OTHER_ALUMNUS = '12121212-1212-4121-8121-121212121212';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const VERSION = '66666666-6666-4666-8666-666666666666';
const INTENT = '88888888-8888-4888-8888-888888888888';
const SCHEDULED_AT = '2026-04-10T09:00:00+03:00';
const OFFER_INSTANT = new Date('2026-03-01T06:00:00Z');

const ctx: ContributionRouteContext = {
  tenantId: TENANT,
  actorUserId: ACTOR,
  scope: { tenantWide: false, organizationIds: [ORG] },
};

type Relationship = {
  alumnus_id: string;
  status: 'current' | 'stale' | 'withdrawn';
} | null;

function ports(
  relationship: Relationship = { alumnus_id: ALUMNUS, status: 'current' },
  aggregate: EngagementAggregateFacts | null = {
    alumnus_id: ALUMNUS,
    kind: 'GUEST_SERVICE',
    status: 'verified',
  },
  calendar: { timezone: string; timezone_calendar_version: string } | null = {
    timezone: 'Africa/Nairobi',
    timezone_calendar_version: 'tz-2026a',
  },
): EngagementPorts {
  return {
    relationshipFacts: async () => relationship,
    engagementAggregate: async () => aggregate,
    schoolCalendar: async () => calendar,
  };
}

function makeDeps(
  record: Record<string, unknown> | null,
  enginePorts: EngagementPorts = ports(),
  priorTransition: Record<string, unknown> | null = null,
) {
  const models = {
    alumni_contribution_families: {
      findFirst: jest.fn().mockResolvedValue(record),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    alumni_contribution_transitions: {
      findFirst: jest
        .fn()
        .mockImplementation(async (args: { where: { intent_id?: string } }) =>
          args.where.intent_id ? priorTransition : null,
        ),
      create: jest
        .fn()
        .mockResolvedValue({ id: 'transition-1', version_no: 1 }),
    },
    alumni_contribution_instants: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    ...models,
    $transaction: jest.fn(async (cb: (t: typeof models) => unknown) =>
      cb(models),
    ),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return {
    deps: {
      prisma: prisma as unknown as PrismaService,
      audit: audit as unknown as AuditService,
      engagementPorts: enginePorts,
    },
    prisma,
    audit,
  };
}

function engagementRecord(state: string, extra: Record<string, unknown> = {}) {
  return {
    id: FAMILY,
    family: 'engagement',
    state,
    alumni_id: ALUMNUS,
    leaf_organization_id: ORG,
    engagement_aggregate_id: AGGREGATE,
    scheduled_at: state === 'OFFERED' ? null : new Date(SCHEDULED_AT),
    completion_evidence_ref: null,
    ...extra,
  };
}

const scheduleBody = {
  intent_id: INTENT,
  relationship_version_id: VERSION,
  scheduled_at: SCHEDULED_AT,
} as AlumniContributionAcceptRequestDto;

const completeBody = {
  intent_id: INTENT,
  relationship_version_id: VERSION,
  completion_evidence_ref: 'attendance-register-2026-04-10',
} as AlumniContributionCompleteRequestDto;

function expectNoWrite(prisma: ReturnType<typeof makeDeps>['prisma']) {
  expect(prisma.$transaction).not.toHaveBeenCalled();
  expect(prisma.alumni_contribution_families.updateMany).not.toHaveBeenCalled();
  expect(prisma.alumni_contribution_transitions.create).not.toHaveBeenCalled();
  expect(prisma.alumni_contribution_instants.create).not.toHaveBeenCalled();
}

describe('alumni contribution engagement lifecycle', () => {
  it('US-44.1 schedules an engagement offer OFFERED -> SCHEDULED without money, settlement or custody', async () => {
    const { deps, prisma } = makeDeps(engagementRecord('OFFERED'));
    const result = await dispatchAccept(deps, ctx, FAMILY, scheduleBody);
    expect(result).toMatchObject({
      id: FAMILY,
      family: 'engagement',
      state: 'SCHEDULED',
      transition_version: 1,
      settled: false,
      custody: false,
      monetary_amount: null,
      completion_evidence_ref: null,
    });
    expect(prisma.alumni_contribution_families.updateMany).toHaveBeenCalledWith(
      {
        where: expect.objectContaining({
          id: FAMILY,
          tenant_id: TENANT,
          leaf_organization_id: ORG,
          family: 'engagement',
          state: 'OFFERED',
        }),
        data: expect.objectContaining({
          state: 'SCHEDULED',
          engagement_kind: 'GUEST_SERVICE',
          scheduled_at: new Date(SCHEDULED_AT),
        }),
      },
    );
  });

  it('US-44.1 no shared completed status: engagement cannot reach in-kind or finance states', () => {
    expect(canTransition('engagement', 'OFFERED', 'ACCEPTED')).toBe(false);
    expect(canTransition('engagement', 'SCHEDULED', 'CUSTODY_CONFIRMED')).toBe(
      false,
    );
    expect(canTransition('engagement', 'OFFERED', 'COMPLETED_EVIDENCED')).toBe(
      false,
    );
    expect(
      canTransition('engagement', 'SCHEDULED', 'COMPLETED_EVIDENCED'),
    ).toBe(true);
  });

  it('FR-001 completes a scheduled engagement only with independent evidence and appends a transition', async () => {
    const { deps, prisma, audit } = makeDeps(engagementRecord('SCHEDULED'));
    const result = await dispatchComplete(deps, ctx, FAMILY, completeBody);
    expect(result).toMatchObject({
      state: 'COMPLETED_EVIDENCED',
      completion_evidence_ref: 'attendance-register-2026-04-10',
      monetary_amount: null,
    });
    expect(prisma.alumni_contribution_transitions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        organization_id: ORG,
        contribution_family_id: FAMILY,
        from_state: 'SCHEDULED',
        to_state: 'COMPLETED_EVIDENCED',
        actor_id: ACTOR,
        intent_id: INTENT,
        version_no: 1,
      }),
      select: { id: true, version_no: true },
    });
    // Audit row is written inside the same transaction.
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'alumni_contribution_family',
        resourceId: FAMILY,
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
  });

  it('FR-001 refuses completion without completion_evidence_ref before any write', async () => {
    const { deps, prisma } = makeDeps(engagementRecord('SCHEDULED'));
    const { completion_evidence_ref: _omit, ...withoutEvidence } = completeBody;
    await expect(
      dispatchComplete(
        deps,
        ctx,
        FAMILY,
        withoutEvidence as AlumniContributionCompleteRequestDto,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expectNoWrite(prisma);
  });

  it('FR-001 refuses a blank completion_evidence_ref before any write', async () => {
    const { deps, prisma } = makeDeps(engagementRecord('SCHEDULED'));
    await expect(
      dispatchComplete(deps, ctx, FAMILY, {
        ...completeBody,
        completion_evidence_ref: '   ',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expectNoWrite(prisma);
  });

  it('FR-001 refuses completing an engagement that was never scheduled', async () => {
    const { deps, prisma } = makeDeps(engagementRecord('OFFERED'));
    await expect(
      dispatchComplete(deps, ctx, FAMILY, completeBody),
    ).rejects.toMatchObject({
      response: { code: 'contribution_state_conflict' },
    });
    expectNoWrite(prisma);
  });

  it('FR-001 appends the schedule transition with from/to state, actor, intent and version', async () => {
    const { deps, prisma } = makeDeps(engagementRecord('OFFERED'));
    await dispatchAccept(deps, ctx, FAMILY, scheduleBody);
    expect(prisma.alumni_contribution_transitions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        from_state: 'OFFERED',
        to_state: 'SCHEDULED',
        actor_id: ACTOR,
        intent_id: INTENT,
        version_no: 1,
        request_digest: expect.stringMatching(/^[0-9a-f]{64}$/),
      }),
      select: { id: true, version_no: true },
    });
  });

  it('FR-001 replay with the same intent and content returns the original without a second write', async () => {
    const digest = transitionRequestDigest({
      to_state: 'SCHEDULED',
      relationship_version_id: VERSION,
      scheduled_at: new Date(SCHEDULED_AT).toISOString(),
    });
    const { deps, prisma } = makeDeps(engagementRecord('SCHEDULED'), ports(), {
      to_state: 'SCHEDULED',
      request_digest: digest,
      version_no: 1,
    });
    const result = await dispatchAccept(deps, ctx, FAMILY, scheduleBody);
    expect(result).toMatchObject({ state: 'SCHEDULED', transition_version: 1 });
    expectNoWrite(prisma);
  });

  it('FR-001 replay with the same intent and different content is a 409', async () => {
    const { deps, prisma } = makeDeps(engagementRecord('SCHEDULED'), ports(), {
      to_state: 'SCHEDULED',
      request_digest: 'f'.repeat(64),
      version_no: 1,
    });
    await expect(
      dispatchAccept(deps, ctx, FAMILY, scheduleBody),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expectNoWrite(prisma);
  });

  it('FR-001 a stale expected_version is a 409 and the transaction rolls back', async () => {
    const { deps, prisma } = makeDeps(engagementRecord('OFFERED'));
    prisma.alumni_contribution_transitions.findFirst.mockImplementation(
      async (args: { where: { intent_id?: string } }) =>
        args.where.intent_id ? null : { version_no: 3 },
    );
    await expect(
      dispatchAccept(deps, ctx, FAMILY, {
        ...scheduleBody,
        expected_version: 1,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(
      prisma.alumni_contribution_transitions.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-001 a body with an in-kind-only key on an engagement record is 422 contribution_family_invalid', async () => {
    const { deps, prisma } = makeDeps(engagementRecord('SCHEDULED'));
    await expect(
      dispatchComplete(deps, ctx, FAMILY, {
        ...completeBody,
        custody_outcome: 'received',
      }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expectNoWrite(prisma);
  });

  it('FR-001 an engagement key on an in-kind record is 422 contribution_family_invalid', async () => {
    const { deps, prisma } = makeDeps({
      ...engagementRecord('OFFERED'),
      family: 'in_kind',
    });
    await expect(
      dispatchAccept(deps, ctx, FAMILY, scheduleBody),
    ).rejects.toMatchObject({
      response: { code: 'contribution_family_invalid' },
    });
    expectNoWrite(prisma);
  });

  it('FR-001 finance and legacy records have no accept transition', async () => {
    const { deps, prisma } = makeDeps({
      ...engagementRecord('LEGACY_UNVERIFIED'),
      family: 'LEGACY_UNVERIFIED',
    });
    await expect(
      dispatchAccept(deps, ctx, FAMILY, scheduleBody),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expectNoWrite(prisma);
  });

  it('FR-003 refuses a stale relationship version with 409 relationship_stale, audited by code only', async () => {
    const { deps, prisma, audit } = makeDeps(
      engagementRecord('OFFERED'),
      ports({ alumnus_id: ALUMNUS, status: 'stale' }),
    );
    await expect(
      dispatchAccept(deps, ctx, FAMILY, scheduleBody),
    ).rejects.toMatchObject({
      response: { code: 'relationship_stale' },
    });
    expectNoWrite(prisma);
    const [fact] = audit.logAwait.mock.calls[0];
    expect(fact.resourceType).toBe(
      'alumni_contribution_refusal:relationship_stale',
    );
    expect(JSON.stringify(audit.logAwait.mock.calls)).not.toContain(FAMILY);
    expect(JSON.stringify(audit.logAwait.mock.calls)).not.toContain(ALUMNUS);
  });

  it('FR-003 refuses a withdrawn or other-alumnus relationship version at completion too', async () => {
    for (const relationship of [
      { alumnus_id: ALUMNUS, status: 'withdrawn' as const },
      { alumnus_id: OTHER_ALUMNUS, status: 'current' as const },
      null,
    ]) {
      const { deps, prisma } = makeDeps(
        engagementRecord('SCHEDULED'),
        ports(relationship),
      );
      await expect(
        dispatchComplete(deps, ctx, FAMILY, completeBody),
      ).rejects.toMatchObject({
        response: { code: 'relationship_stale' },
      });
      expectNoWrite(prisma);
    }
  });

  it('FR-003 a record outside the caller tenant or leaf school answers 404 and the query carries both predicates', async () => {
    const { deps, prisma } = makeDeps(null);
    await expect(
      dispatchAccept(deps, ctx, FAMILY, scheduleBody),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.alumni_contribution_families.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: FAMILY,
          tenant_id: TENANT,
          leaf_organization_id: { in: [ORG] },
        }),
      }),
    );
    expectNoWrite(prisma);
  });

  it('FR-003 an unverified engagement aggregate (unconfigured port) refuses scheduling', async () => {
    const { deps, prisma } = makeDeps(
      engagementRecord('OFFERED'),
      ports(undefined, null),
    );
    await expect(
      dispatchAccept(deps, ctx, FAMILY, scheduleBody),
    ).rejects.toMatchObject({
      response: { code: 'engagement_aggregate_unverified' },
    });
    expectNoWrite(prisma);
  });

  it('FR-007 records the acceptance instant at schedule time with school-local value, calendar version and source', async () => {
    const { deps, prisma } = makeDeps(engagementRecord('OFFERED'));
    await dispatchAccept(deps, ctx, FAMILY, scheduleBody);
    expect(prisma.alumni_contribution_instants.create).toHaveBeenCalledTimes(1);
    const { data } =
      prisma.alumni_contribution_instants.create.mock.calls[0][0];
    expect(data).toMatchObject({
      tenant_id: TENANT,
      contribution_family_id: FAMILY,
      kind: 'acceptance',
      timezone_calendar_version: 'tz-2026a',
      source: 'engagement_schedule_operation',
    });
    expect(typeof data.local_value).toBe('string');
  });

  it('FR-007 the offer instant is never reused as the accepted or completed time', async () => {
    const accept = makeDeps(
      engagementRecord('OFFERED', { created_at: OFFER_INSTANT }),
    );
    await dispatchAccept(accept.deps, ctx, FAMILY, scheduleBody);
    const accepted =
      accept.prisma.alumni_contribution_instants.create.mock.calls[0][0].data;
    expect(accepted.kind).toBe('acceptance');
    expect(accepted.instant_utc).not.toEqual(OFFER_INSTANT);
    expect(accepted.source).not.toBe('offer_operation');

    const complete = makeDeps(
      engagementRecord('SCHEDULED', { created_at: OFFER_INSTANT }),
    );
    await dispatchComplete(complete.deps, ctx, FAMILY, completeBody);
    const completed =
      complete.prisma.alumni_contribution_instants.create.mock.calls[0][0].data;
    expect(completed.kind).toBe('service_completion');
    expect(completed.instant_utc).not.toEqual(OFFER_INSTANT);
    expect(completed.source).toBe('engagement_completion_operation');
  });

  it('FR-007 an unconfigured school calendar refuses with 409 school_calendar_unconfigured and writes nothing', async () => {
    const { deps, prisma } = makeDeps(
      engagementRecord('OFFERED'),
      ports(undefined, undefined, null),
    );
    await expect(
      dispatchAccept(deps, ctx, FAMILY, scheduleBody),
    ).rejects.toMatchObject({
      response: { code: 'school_calendar_unconfigured' },
    });
    expectNoWrite(prisma);
  });

  it('FR-001 capability vocabulary is complete and deny-by-default (OWNER-GRANT-001 open)', () => {
    expect(ALUMNI_CONTRIBUTION_CAPABILITY_LIST).toEqual([
      'alumni.contribution.read',
      'alumni.contribution.offer',
      'alumni.contribution.accept',
      'alumni.contribution.complete',
      'alumni.contribution.link-finance',
      'alumni.contribution.correct',
    ]);
    for (const capability of ALUMNI_CONTRIBUTION_CAPABILITY_LIST) {
      expect(
        alumniContributionCapabilityGranted(capability, ['admin', 'principal']),
      ).toBe(false);
    }
    expect(alumniContributionCapabilityGranted('alumni.*', ['admin'])).toBe(
      false,
    );
  });
});
