import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ReviewSupportCueDto } from './dto/support-cue.dto';
import type { SupportCueState } from './lms-analytics-recognition.helper';
import {
  SupportCueReviewRecord,
  SupportCueReviewWrite,
  supportCueReviewDigest,
} from './support-cue-review-intent.helper';
import { SupportCuesPrismaStore } from './support-cues-prisma.store';
import { SupportCuesReviewController } from './support-cues-review.controller';
import {
  CueScope,
  SupportCueRow,
  SupportCueStore,
  SupportCuesService,
} from './support-cues.service';

/**
 * FR-005 / US-63.2, spec API table: POST /analytics/support-cues/:cueId/review
 * takes `{ intent_id, outcome, note }`. The note is stored with the review
 * (NEEDS_INFO records the request), intent_id and note are in the atomic
 * support_cue.reviewed audit row, an identical replay returns the first result
 * and a reused intent with a different body is refused with
 * IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST.
 */
const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '70000000-0000-4000-8000-000000000001';
const SCOPE: CueScope = { tenantId: TENANT, organizationId: SCHOOL };
const CUE = 'f0000000-0000-4000-8000-000000000001';
const REVIEWER_A = '40000000-0000-4000-8000-000000000001';
const REVIEWER_B = '40000000-0000-4000-8000-000000000002';
const INTENT_1 = 'a0000000-0000-4000-8000-000000000001';
const INTENT_2 = 'a0000000-0000-4000-8000-000000000002';
const NOW = new Date('2026-11-12T08:00:00Z');

class InMemoryCueStore implements SupportCueStore {
  cues = new Map<string, SupportCueRow>();
  reviews = new Map<string, SupportCueReviewRecord>();
  transitions = 0;
  raceOnNextWrite: SupportCueReviewRecord | null = null;
  /** Simulates the tenant-unique intent already used in another school. */
  raceWithoutPrior = false;

  async insertCue(_scope: CueScope, row: SupportCueRow) {
    this.cues.set(row.id, { ...row });
  }
  async findCue(_scope: CueScope, cueId: string) {
    const row = this.cues.get(cueId);
    return row ? { ...row } : null;
  }
  async isReviewerForLeaf(_scope: CueScope, actorId: string) {
    return actorId === REVIEWER_A || actorId === REVIEWER_B;
  }
  async findReviewQueue() {
    return [];
  }
  async countOpen() {
    return 0;
  }
  async findReviewByIntent(_scope: CueScope, intentId: string) {
    return this.reviews.get(intentId) ?? null;
  }
  async applyTransition(
    _scope: CueScope,
    cueId: string,
    from: SupportCueState,
    to: SupportCueState,
    reviewerId: string | null,
    review?: SupportCueReviewWrite,
  ) {
    if (this.raceWithoutPrior) {
      this.raceWithoutPrior = false;
      throw new Error('INTENT_ALREADY_RECORDED');
    }
    if (this.raceOnNextWrite) {
      this.reviews.set(this.raceOnNextWrite.intentId, this.raceOnNextWrite);
      this.raceOnNextWrite = null;
      throw new Error('INTENT_ALREADY_RECORDED');
    }
    const row = this.cues.get(cueId);
    if (!row || row.state !== from) return false;
    this.transitions += 1;
    row.state = to;
    row.reviewedBy = reviewerId;
    row.reviewedAt = review?.reviewedAt ?? NOW;
    if (review && reviewerId) {
      const { reviewedAt, ...stored } = review;
      this.reviews.set(review.intentId, {
        ...stored,
        cueId,
        reviewerId,
        toState: to,
        createdAt: reviewedAt,
      });
    }
    return true;
  }
}

function seedCue(
  store: InMemoryCueStore,
  state: SupportCueState = 'SUGGESTED',
) {
  store.cues.set(CUE, {
    id: CUE,
    studentId: '50000000-0000-4000-8000-000000000001',
    reasonCodes: ['SOURCE_MISSING'],
    sources: ['assignments'],
    missingSources: ['forum'],
    limits: 'A prompt for review, not a finding.',
    state,
    reviewedBy: null,
    reviewedAt: null,
  });
}

describe('FR-005 review DTO carries intent_id and a bounded note', () => {
  async function errorsFor(body: Record<string, unknown>) {
    const errors = await validate(plainToInstance(ReviewSupportCueDto, body));
    return errors.map((e) => e.property);
  }

  it('FR-005 requires a UUID intent_id', async () => {
    expect(await errorsFor({ outcome: 'CONFIRM' })).toContain('intent_id');
    expect(
      await errorsFor({ intent_id: 'not-a-uuid', outcome: 'CONFIRM' }),
    ).toContain('intent_id');
    expect(
      await errorsFor({ intent_id: INTENT_1, outcome: 'CONFIRM' }),
    ).toEqual([]);
  });

  it('FR-005 accepts an optional note up to 2000 characters and refuses a longer one', async () => {
    expect(
      await errorsFor({
        intent_id: INTENT_1,
        outcome: 'NEEDS_INFO',
        note: 'Please add the forum export.',
      }),
    ).toEqual([]);
    expect(
      await errorsFor({
        intent_id: INTENT_1,
        outcome: 'NEEDS_INFO',
        note: 'x'.repeat(2001),
      }),
    ).toContain('note');
  });
});

describe('FR-005 review intent replay and note storage (service)', () => {
  it('FR-005 NEEDS_INFO keeps the cue UNDER_REVIEW and stores the note as the request', async () => {
    const store = new InMemoryCueStore();
    seedCue(store);
    const service = new SupportCuesService(store);
    const result = await service.reviewCue(
      SCOPE,
      REVIEWER_A,
      CUE,
      {
        intentId: INTENT_1,
        outcome: 'NEEDS_INFO',
        note: 'Need the forum export',
      },
      NOW,
    );
    expect(result.state).toBe('UNDER_REVIEW');
    const stored = store.reviews.get(INTENT_1);
    expect(stored).toMatchObject({
      cueId: CUE,
      reviewerId: REVIEWER_A,
      outcome: 'NEEDS_INFO',
      note: 'Need the forum export',
      toState: 'UNDER_REVIEW',
      requestDigest: supportCueReviewDigest(
        CUE,
        'NEEDS_INFO',
        'Need the forum export',
      ),
    });
  });

  it('FR-005 a replay with the same intent and body returns the first result and writes nothing', async () => {
    const store = new InMemoryCueStore();
    seedCue(store);
    const service = new SupportCuesService(store);
    const body = {
      intentId: INTENT_1,
      outcome: 'CONFIRM' as const,
      note: null,
    };
    const first = await service.reviewCue(SCOPE, REVIEWER_A, CUE, body, NOW);
    const replay = await service.reviewCue(
      SCOPE,
      REVIEWER_A,
      CUE,
      body,
      new Date('2026-11-12T09:00:00Z'),
    );
    expect(first.state).toBe('CONFIRMED_BY_HUMAN');
    expect(first.reviewedAt).toEqual(NOW);
    // The replay returns the first result, including its review instant.
    expect(replay).toEqual(first);
    expect(store.cues.get(CUE)?.reviewedAt).toEqual(NOW);
    expect(store.transitions).toBe(1);
    expect(store.reviews.size).toBe(1);
  });

  it.each([
    ['a different outcome', { outcome: 'DISMISS' as const, note: null }],
    ['a different note', { outcome: 'NEEDS_INFO' as const, note: 'other' }],
  ])(
    'FR-005 the same intent with %s is refused with IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    async (_label, changed) => {
      const store = new InMemoryCueStore();
      seedCue(store);
      const service = new SupportCuesService(store);
      await service.reviewCue(
        SCOPE,
        REVIEWER_A,
        CUE,
        { intentId: INTENT_1, outcome: 'NEEDS_INFO', note: 'first' },
        NOW,
      );
      const attempt = service.reviewCue(
        SCOPE,
        REVIEWER_A,
        CUE,
        { intentId: INTENT_1, ...changed },
        NOW,
      );
      await expect(attempt).rejects.toBeInstanceOf(ConflictException);
      await expect(attempt).rejects.toMatchObject({
        response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
      });
      expect(store.transitions).toBe(1);
      expect(store.cues.get(CUE)?.state).toBe('UNDER_REVIEW');
    },
  );

  it('FR-005 another reviewer reusing the intent is refused, not replayed', async () => {
    const store = new InMemoryCueStore();
    seedCue(store);
    const service = new SupportCuesService(store);
    const body = {
      intentId: INTENT_1,
      outcome: 'NEEDS_INFO' as const,
      note: null,
    };
    await service.reviewCue(SCOPE, REVIEWER_A, CUE, body, NOW);
    await expect(
      service.reviewCue(SCOPE, REVIEWER_B, CUE, body, NOW),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('FR-005 a lost unique-intent race replays the review the winner recorded', async () => {
    const store = new InMemoryCueStore();
    seedCue(store);
    const service = new SupportCuesService(store);
    store.raceOnNextWrite = {
      intentId: INTENT_2,
      outcome: 'DISMISS',
      note: null,
      requestDigest: supportCueReviewDigest(CUE, 'DISMISS', null),
      cueId: CUE,
      reviewerId: REVIEWER_A,
      toState: 'DISMISSED',
      createdAt: NOW,
    };
    const result = await service.reviewCue(
      SCOPE,
      REVIEWER_A,
      CUE,
      { intentId: INTENT_2, outcome: 'DISMISS', note: null },
      NOW,
    );
    expect(result).toEqual({ state: 'DISMISSED', reviewedAt: NOW });
  });
});

describe('FR-005 an intent used in another school of the tenant', () => {
  it('FR-005 a unique-intent race with no prior in this school is a 409, not a 500', async () => {
    const store = new InMemoryCueStore();
    seedCue(store);
    store.raceWithoutPrior = true;
    const service = new SupportCuesService(store);
    await expect(
      service.reviewCue(
        SCOPE,
        REVIEWER_A,
        CUE,
        { intentId: INTENT_2, outcome: 'CONFIRM', note: null },
        NOW,
      ),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });
});

describe('FR-005 review row and audit row commit together (Prisma store)', () => {
  function makePrisma() {
    const tx = {
      support_cues: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      support_cue_reviews: { create: jest.fn().mockResolvedValue({}) },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (client: typeof tx) => unknown) =>
        fn(tx),
      ),
      support_cue_reviews: { findFirst: jest.fn() },
    };
    return { prisma, tx };
  }
  const write: SupportCueReviewWrite = {
    intentId: INTENT_1,
    outcome: 'NEEDS_INFO',
    note: 'Need the forum export',
    requestDigest: supportCueReviewDigest(
      CUE,
      'NEEDS_INFO',
      'Need the forum export',
    ),
    reviewedAt: NOW,
  };

  it('FR-005 writes the review row with the note and intent and puts both in support_cue.reviewed', async () => {
    const { prisma, tx } = makePrisma();
    const store = new SupportCuesPrismaStore(prisma as never);
    await store.applyTransition(
      SCOPE,
      CUE,
      'SUGGESTED',
      'UNDER_REVIEW',
      REVIEWER_A,
      write,
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.support_cue_reviews.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        cue_id: CUE,
        intent_id: INTENT_1,
        reviewer_id: REVIEWER_A,
        outcome: 'NEEDS_INFO',
        note: 'Need the forum export',
        request_digest: write.requestDigest,
        from_state: 'SUGGESTED',
        to_state: 'UNDER_REVIEW',
        created_at: NOW,
      }),
    });
    // One instant stamps the cue and the review row (replay returns it).
    expect(tx.support_cues.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ reviewed_at: NOW }),
      }),
    );
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'support_cue.reviewed',
        resource_id: CUE,
        changes: {
          from: 'SUGGESTED',
          to: 'UNDER_REVIEW',
          outcome: 'NEEDS_INFO',
          intent_id: INTENT_1,
          note: 'Need the forum export',
        },
      }),
    });
  });

  it('FR-005 a unique-intent violation rolls back and surfaces INTENT_ALREADY_RECORDED', async () => {
    const { prisma, tx } = makePrisma();
    tx.support_cue_reviews.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    const store = new SupportCuesPrismaStore(prisma as never);
    await expect(
      store.applyTransition(
        SCOPE,
        CUE,
        'SUGGESTED',
        'UNDER_REVIEW',
        REVIEWER_A,
        write,
      ),
    ).rejects.toThrow('INTENT_ALREADY_RECORDED');
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('FR-005 an intent lookup predicates tenant and school', async () => {
    const { prisma } = makePrisma();
    prisma.support_cue_reviews.findFirst.mockResolvedValue(null);
    const store = new SupportCuesPrismaStore(prisma as never);
    await store.findReviewByIntent(SCOPE, INTENT_1);
    expect(prisma.support_cue_reviews.findFirst).toHaveBeenCalledWith({
      where: {
        intent_id: INTENT_1,
        tenant_id: TENANT,
        organization_id: SCHOOL,
      },
    });
  });
});

describe('FR-005 the review route passes intent_id and the note through', () => {
  it('FR-005 forwards intent_id, outcome and the trimmed note to the service', async () => {
    const cues = {
      reviewCue: jest.fn().mockResolvedValue({ state: 'UNDER_REVIEW' }),
    };
    const prisma = {
      support_cues: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: SCHOOL }),
      },
      // An administrator role grant: the whole school leaf.
      access_grants: { findMany: async () => [{ id: 'grant-1' }] },
      access_grant_revocations: { findMany: async () => [] },
    };
    const controller = new SupportCuesReviewController(
      cues as never,
      prisma as never,
    );
    const req = {
      user: { sub: REVIEWER_A, tenant_id: TENANT },
      capabilityGrants: {
        'analytics.support_cue.review': {
          tenantWide: false,
          organizationIds: [SCHOOL],
        },
      },
    };
    await controller.reviewCue(
      CUE,
      { intent_id: INTENT_1, outcome: 'NEEDS_INFO', note: '  Need export  ' },
      req as never,
    );
    expect(prisma.support_cues.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: CUE, tenant_id: TENANT } }),
    );
    expect(cues.reviewCue).toHaveBeenCalledWith(
      SCOPE,
      REVIEWER_A,
      CUE,
      { intentId: INTENT_1, outcome: 'NEEDS_INFO', note: 'Need export' },
      expect.any(Date),
    );
  });
});
