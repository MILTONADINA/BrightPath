import {
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { acceptInKindOffer } from './alumni-contribution-acceptance.helper';
import { completeInKindCustody } from './alumni-contribution-custody.helper';
import { transitionRequestDigest } from './alumni-contribution-engagement-write.helper';
import {
  contributionRouteContext,
  dispatchAccept,
  dispatchComplete,
  engagementView,
  UNCONFIGURED_ENGAGEMENT_PORTS,
} from './alumni-contribution-engagement.helper';

jest.mock('./alumni-contribution-acceptance.helper', () => ({
  ...jest.requireActual('./alumni-contribution-acceptance.helper'),
  acceptInKindOffer: jest.fn(),
}));
jest.mock('./alumni-contribution-custody.helper', () => ({
  completeInKindCustody: jest.fn(),
}));

describe('contribution engagement views', () => {
  it('reads the actor from sub or userId', () => {
    expect(
      contributionRouteContext({
        user: { tenant_id: 'tenant-test-1', sub: 'sub-1' },
        organizationScope: { tenantWide: true },
      } as never),
    ).toEqual({
      tenantId: 'tenant-test-1',
      actorUserId: 'sub-1',
      scope: { tenantWide: true },
    });
    expect(
      contributionRouteContext({
        user: { tenant_id: 'tenant-test-1', userId: 'user-1' },
      } as never).actorUserId,
    ).toBe('user-1');
  });

  it('formats a scheduled instant and leaves a missing one null', () => {
    expect(engagementView('fam-1', 'SCHEDULED', 1, null, null)).toMatchObject({
      scheduled_at: null,
      state: 'SCHEDULED',
      settled: false,
    });
    expect(
      engagementView(
        'fam-1',
        'COMPLETED_EVIDENCED',
        2,
        '2026-06-01T00:00:00.000Z',
        'ev-1',
      ).scheduled_at,
    ).toBe('2026-06-01T00:00:00.000Z');
  });
});

describe('unconfigured engagement and invalid families', () => {
  it('returns null from every unconfigured port', async () => {
    await expect(
      UNCONFIGURED_ENGAGEMENT_PORTS.engagementAggregate('t', 'o', 'a'),
    ).resolves.toBeNull();
    await expect(
      UNCONFIGURED_ENGAGEMENT_PORTS.relationshipFacts('t', 'r'),
    ).resolves.toBeNull();
    await expect(
      UNCONFIGURED_ENGAGEMENT_PORTS.schoolCalendar('t', 'o'),
    ).resolves.toBeNull();
  });

  it('refuses accept and complete for a finance family', async () => {
    const prisma = {
      alumni_contribution_families: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'fam-1',
          family: 'finance',
          state: 'OFFERED',
          alumni_id: 'alum-1',
          leaf_organization_id: 'org-test-1',
          engagement_aggregate_id: null,
          scheduled_at: null,
          completion_evidence_ref: null,
        }),
      },
    };
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    const deps = { prisma, audit };
    const ctx = {
      tenantId: 'tenant-test-1',
      actorUserId: 'user-test-1',
      scope: { tenantWide: true, organizationIds: [] },
    };
    await expect(
      dispatchAccept(deps as never, ctx, 'fam-1', {} as never),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    await expect(
      dispatchComplete(deps as never, ctx, 'fam-1', {} as never),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(audit.logAwait).toHaveBeenCalled();
    expect(prisma.alumni_contribution_families.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'fam-1',
          tenant_id: 'tenant-test-1',
        }),
      }),
    );
  });
});

describe('dispatch by family', () => {
  const REL = '11111111-1111-4111-8111-111111111111';
  const INTENT = '22222222-2222-4222-8222-222222222222';
  const ctx = {
    tenantId: 'tenant-test-1',
    actorUserId: 'user-test-1',
    scope: { tenantWide: true, organizationIds: [] },
  };
  const row = (over: Record<string, unknown>) => ({
    id: 'fam-1',
    family: 'in_kind',
    state: 'OFFERED',
    alumni_id: 'alum-1',
    leaf_organization_id: 'org-test-1',
    engagement_aggregate_id: 'agg-1',
    scheduled_at: null,
    completion_evidence_ref: null,
    ...over,
  });
  function mk(record: unknown, prior: unknown = null) {
    const prisma = {
      alumni_contribution_families: {
        findFirst: jest.fn().mockResolvedValue(record),
      },
      alumni_contribution_transitions: {
        findFirst: jest.fn().mockResolvedValue(prior),
      },
    };
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    return { prisma, audit };
  }

  beforeEach(() => {
    (acceptInKindOffer as jest.Mock)
      .mockReset()
      .mockResolvedValue({ id: 'fam-1', state: 'ACCEPTED' });
    (completeInKindCustody as jest.Mock)
      .mockReset()
      .mockResolvedValue({ id: 'fam-1', state: 'COMPLETED' });
  });

  it('accepts an in-kind offer through the validated DTO with the unconfigured acceptance ports', async () => {
    const deps = mk(row({}));
    const out = await dispatchAccept(deps as never, ctx, 'fam-1', {
      relationship_version_id: REL,
      intent_id: 'idem-test-1',
    } as never);
    expect(out).toEqual({ id: 'fam-1', state: 'ACCEPTED' });
    const [accDeps, , famId, dto] = (acceptInKindOffer as jest.Mock).mock
      .calls[0];
    expect(famId).toBe('fam-1');
    expect(dto).toMatchObject({
      relationship_version_id: REL,
      intent_id: 'idem-test-1',
    });
    expect(accDeps.ports).toBeDefined();
  });

  it('refuses an in-kind accept that carries the engagement-only schedule key', async () => {
    const deps = mk(row({}));
    await expect(
      dispatchAccept(deps as never, ctx, 'fam-1', {
        relationship_version_id: REL,
        intent_id: 'idem-test-1',
        scheduled_at: '2026-12-01T00:00:00Z',
      } as never),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(acceptInKindOffer).not.toHaveBeenCalled();
  });

  it('completes an in-kind custody handover through its DTO', async () => {
    const deps = mk(row({}));
    const out = await dispatchComplete(deps as never, ctx, 'fam-1', {
      intent_id: 'idem-test-1',
      relationship_version_id: REL,
      evidence_reference: 'ev-1',
      custody_outcome: 'received',
    } as never);
    expect(out).toEqual({ id: 'fam-1', state: 'COMPLETED' });
    expect((completeInKindCustody as jest.Mock).mock.calls[0][2]).toBe('fam-1');
    expect((completeInKindCustody as jest.Mock).mock.calls[0][3]).toMatchObject(
      { evidence_reference: 'ev-1' },
    );
  });

  it('refuses an in-kind completion that carries the engagement-only evidence key', async () => {
    const deps = mk(row({}));
    await expect(
      dispatchComplete(deps as never, ctx, 'fam-1', {
        intent_id: 'idem-test-1',
        relationship_version_id: REL,
        completion_evidence_ref: 'ev-1',
      } as never),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(completeInKindCustody).not.toHaveBeenCalled();
  });

  it('refuses scheduling an engagement without an authenticated actor, after the aggregate checks pass', async () => {
    const deps = {
      ...mk(row({ family: 'engagement' })),
      engagementPorts: {
        relationshipFacts: jest
          .fn()
          .mockResolvedValue({ status: 'current', alumnus_id: 'alum-1' }),
        engagementAggregate: jest
          .fn()
          .mockResolvedValue({
            status: 'verified',
            alumnus_id: 'alum-1',
            kind: 'mentoring',
          }),
        schoolCalendar: jest.fn(),
      },
    };
    await expect(
      dispatchAccept(
        deps as never,
        { ...ctx, actorUserId: null } as never,
        'fam-1',
        {
          relationship_version_id: REL,
          intent_id: INTENT,
          scheduled_at: '2026-12-01T10:00:00.000Z',
        } as never,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(deps.engagementPorts.schoolCalendar).not.toHaveBeenCalled();
  });

  describe('completing an engagement', () => {
    const body = {
      relationship_version_id: REL,
      intent_id: INTENT,
      completion_evidence_ref: ' ev-1 ',
    };
    const digest = transitionRequestDigest({
      to_state: 'COMPLETED_EVIDENCED',
      relationship_version_id: REL,
      completion_evidence_ref: 'ev-1',
    });
    const rec = row({
      family: 'engagement',
      state: 'SCHEDULED',
      scheduled_at: new Date('2026-12-01T10:00:00.000Z'),
      completion_evidence_ref: 'ev-0',
    });

    it('replays the committed completion with its transition version', async () => {
      const deps = mk(rec, {
        to_state: 'COMPLETED_EVIDENCED',
        request_digest: digest,
        version_no: 4,
      });
      const out = await dispatchComplete(
        deps as never,
        ctx,
        'fam-1',
        body as never,
      );
      expect(out).toMatchObject({
        id: 'fam-1',
        state: 'COMPLETED_EVIDENCED',
        transition_version: 4,
        scheduled_at: '2026-12-01T10:00:00.000Z',
        completion_evidence_ref: 'ev-0',
        settled: false,
        custody: false,
      });
    });

    it('answers 409 when the same intent carries different content', async () => {
      const deps = mk(rec, {
        to_state: 'COMPLETED_EVIDENCED',
        request_digest: 'other',
        version_no: 4,
      });
      await expect(
        dispatchComplete(deps as never, ctx, 'fam-1', body as never),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });
});
