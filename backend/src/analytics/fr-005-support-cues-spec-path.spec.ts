import { ForbiddenException, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { ANALYTICS_CAPABILITY_KEY } from './analytics-capability.guard';
import { SupportCuesReviewController } from './support-cues-review.controller';
import {
  CueScope,
  SupportCueRow,
  SupportCueStore,
  SupportCuesService,
} from './support-cues.service';

/**
 * FR-005, spec API table: GET /analytics/support-cues is the review queue.
 * The spec path and the existing /review-queue path share one read: the same
 * capability (analytics.support_cue.review), the same school-scope check and
 * the same page cap (<= 100). Rows carry exactly the cue fields, never a
 * learner id (open question O-63-R6-1).
 */
const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '70000000-0000-4000-8000-000000000001';
const OTHER_SCHOOL = '70000000-0000-4000-8000-000000000002';
const REVIEWER = '40000000-0000-4000-8000-000000000001';

function request(schools: string[]) {
  return {
    user: { sub: REVIEWER, tenant_id: TENANT },
    capabilityGrants: {
      'analytics.support_cue.review': {
        tenantWide: false,
        organizationIds: schools,
      },
    },
  };
}

class QueueStore implements SupportCueStore {
  queueCalls: Array<{ scope: CueScope; cursor: string | null; limit: number }> =
    [];
  constructor(private readonly rows: SupportCueRow[]) {}
  async insertCue() {}
  async findCue() {
    return null;
  }
  async isReviewerForLeaf() {
    return true;
  }
  async findReviewQueue(scope: CueScope, cursor: string | null, limit: number) {
    this.queueCalls.push({ scope, cursor, limit });
    return this.rows.slice(0, limit);
  }
  async countOpen() {
    return this.rows.length;
  }
  async applyTransition() {
    return false;
  }
}

/** The reviewer holds an administrator role grant: the whole school leaf. */
const administrator = {
  access_grants: { findMany: async () => [{ id: 'grant-1' }] },
  access_grant_revocations: { findMany: async () => [] },
};

function cue(id: string): SupportCueRow {
  return {
    id,
    studentId: '50000000-0000-4000-8000-000000000001',
    reasonCodes: ['SOURCE_MISSING'],
    sources: ['assignments'],
    missingSources: ['forum'],
    limits: 'A prompt for review, not a finding.',
    state: 'SUGGESTED',
    reviewedBy: null,
    reviewedAt: null,
  };
}

describe('FR-005 GET /analytics/support-cues (spec path)', () => {
  const proto = SupportCuesReviewController.prototype;

  it('FR-005 is mounted at the controller root as a GET with the review capability', () => {
    expect(
      Reflect.getMetadata(PATH_METADATA, SupportCuesReviewController),
    ).toBe('analytics/support-cues');
    expect(Reflect.getMetadata(PATH_METADATA, proto.listQueue)).toBe('/');
    expect(Reflect.getMetadata(METHOD_METADATA, proto.listQueue)).toBe(
      RequestMethod.GET,
    );
    expect(
      Reflect.getMetadata(ANALYTICS_CAPABILITY_KEY, proto.listQueue),
    ).toEqual(['analytics.support_cue.review']);
  });

  it('FR-005 keeps /review-queue working under the same capability', () => {
    expect(Reflect.getMetadata(PATH_METADATA, proto.reviewQueue)).toBe(
      'review-queue',
    );
    expect(
      Reflect.getMetadata(ANALYTICS_CAPABILITY_KEY, proto.reviewQueue),
    ).toEqual(['analytics.support_cue.review']);
  });

  it('FR-005 both paths return the same page with the spec row shape and no learner id', async () => {
    const store = new QueueStore([cue('c1'), cue('c2')]);
    const controller = new SupportCuesReviewController(
      new SupportCuesService(store),
      administrator as never,
    );
    const query = { organization_id: SCHOOL, limit: 1 };
    const spec = await controller.listQueue(query, request([SCHOOL]) as never);
    const legacy = await controller.reviewQueue(
      query,
      request([SCHOOL]) as never,
    );
    expect(spec).toEqual(legacy);
    expect(spec.rows).toHaveLength(1);
    expect(Object.keys(spec.rows[0]).sort()).toEqual(
      [
        'cueId',
        'limits',
        'missingSources',
        'reasonCodes',
        'sources',
        'state',
      ].sort(),
    );
    expect(spec.rows[0]).not.toHaveProperty('studentId');
    expect(spec.nextCursor).toBe('c1');
    expect(spec.totalOpen).toBe(2);
    expect(store.queueCalls[0]).toEqual({
      scope: { tenantId: TENANT, organizationId: SCHOOL },
      cursor: null,
      limit: 2,
    });
  });

  it('FR-005 refuses a school outside the caller grant before any read', async () => {
    const store = new QueueStore([cue('c1')]);
    const controller = new SupportCuesReviewController(
      new SupportCuesService(store),
      {} as never,
    );
    expect(() =>
      controller.listQueue(
        { organization_id: OTHER_SCHOOL },
        request([SCHOOL]) as never,
      ),
    ).toThrow(ForbiddenException);
    expect(store.queueCalls).toHaveLength(0);
  });

  it('FR-005 refuses a caller with no grant (CAPABILITY.NOT_GRANTED)', () => {
    const controller = new SupportCuesReviewController(
      new SupportCuesService(new QueueStore([])),
      {} as never,
    );
    expect(() =>
      controller.listQueue({ organization_id: SCHOOL }, {
        user: { sub: REVIEWER, tenant_id: TENANT },
      } as never),
    ).toThrow(ForbiddenException);
  });

  it('FR-005 rejects a page larger than 100', async () => {
    const controller = new SupportCuesReviewController(
      new SupportCuesService(new QueueStore([])),
      administrator as never,
    );
    await expect(
      controller.listQueue(
        { organization_id: SCHOOL, limit: 101 },
        request([SCHOOL]) as never,
      ),
    ).rejects.toMatchObject({
      response: { code: 'SUPPORT_CUE.PAGE.LIMIT_INVALID' },
    });
  });
});
