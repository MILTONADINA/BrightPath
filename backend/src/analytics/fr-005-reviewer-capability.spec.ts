import { SupportCuesPrismaStore } from './support-cues-prisma.store';
import { ParticipationContestPrismaStore } from './participation-contest-prisma.store';
import { SupportCueGenerationService } from './support-cue-generation.service';
import type { AnalyticsCapabilityGrantSource } from './analytics-capability.guard';
import type { LmsAnalyticsRecognitionCapability } from '../common/capabilities/lms-analytics-recognition.capabilities';

/**
 * FR-005 / FR-003 (feature 63, CTO 10:20): the reviewer check inside the stores
 * is a capability grant for the exact school leaf, not a role-name lookup. With
 * no grant source the default grants nothing (OWNER-GRANT-001), so no one is a
 * reviewer. The Prisma stub has no user_roles model: a role lookup would throw.
 */
describe('FR-005 reviewer capability in the cue and contest stores', () => {
  const SCOPE = { tenantId: 'tenant-1', organizationId: 'school-a' };
  const ACTOR = 'actor-1';

  function source(
    table: Partial<
      Record<
        LmsAnalyticsRecognitionCapability,
        { tenantWide: boolean; organizationIds: string[] }
      >
    >,
  ): AnalyticsCapabilityGrantSource & { calls: unknown[][] } {
    const calls: unknown[][] = [];
    return {
      calls,
      grantedScope: async (...args) => {
        calls.push(args);
        return table[args[2]] ?? null;
      },
    };
  }

  const prisma = {} as never;

  it('FR-005 with no grant source nobody is a reviewer', async () => {
    await expect(
      new SupportCuesPrismaStore(prisma).isReviewerForLeaf(SCOPE, ACTOR),
    ).resolves.toBe(false);
    await expect(
      new ParticipationContestPrismaStore(prisma).isReviewerForLeaf(
        SCOPE,
        ACTOR,
      ),
    ).resolves.toBe(false);
  });

  it('FR-005 a review grant for the leaf makes the actor a reviewer, asked under tenant and actor', async () => {
    const grants = source({
      'analytics.support_cue.review': {
        tenantWide: false,
        organizationIds: ['school-a'],
      },
    });
    const store = new SupportCuesPrismaStore(prisma, grants);
    await expect(store.isReviewerForLeaf(SCOPE, ACTOR)).resolves.toBe(true);
    expect(grants.calls).toEqual([
      ['tenant-1', ACTOR, 'analytics.support_cue.review'],
    ]);
  });

  it('FR-005 a grant for another school never covers this leaf', async () => {
    const grants = source({
      'analytics.support_cue.review': {
        tenantWide: false,
        organizationIds: ['school-b'],
      },
      'analytics.participation.contest.review': {
        tenantWide: false,
        organizationIds: ['school-b'],
      },
    });
    await expect(
      new SupportCuesPrismaStore(prisma, grants).isReviewerForLeaf(
        SCOPE,
        ACTOR,
      ),
    ).resolves.toBe(false);
    await expect(
      new ParticipationContestPrismaStore(prisma, grants).isReviewerForLeaf(
        SCOPE,
        ACTOR,
      ),
    ).resolves.toBe(false);
  });

  it('FR-005 generating and reviewing are separate capabilities', async () => {
    const grants = source({
      'analytics.support_cue.generate': {
        tenantWide: false,
        organizationIds: ['school-a'],
      },
    });
    const store = new SupportCuesPrismaStore(prisma, grants);
    await expect(
      store.isReviewerForLeaf(SCOPE, ACTOR, 'generate'),
    ).resolves.toBe(true);
    await expect(store.isReviewerForLeaf(SCOPE, ACTOR, 'review')).resolves.toBe(
      false,
    );
  });

  it('FR-005 the generation service asks for the generate capability', async () => {
    const store = {
      isReviewerForLeaf: jest.fn().mockResolvedValue(false),
    };
    await expect(
      new SupportCueGenerationService(
        store as never,
      ).generateFromIndicatorValue(SCOPE, ACTOR, {
        valueId: 'v1',
        intentId: 'i1',
      }),
    ).rejects.toMatchObject({
      response: { code: 'SUPPORT_CUE.VALUE.NOT_FOUND' },
    });
    expect(store.isReviewerForLeaf).toHaveBeenCalledWith(
      SCOPE,
      ACTOR,
      'generate',
    );
  });

  it('FR-003 a contest review grant for the leaf makes the actor a contest reviewer', async () => {
    const grants = source({
      'analytics.participation.contest.review': {
        tenantWide: true,
        organizationIds: [],
      },
    });
    await expect(
      new ParticipationContestPrismaStore(prisma, grants).isReviewerForLeaf(
        SCOPE,
        ACTOR,
      ),
    ).resolves.toBe(true);
  });
});
