import { ForbiddenException, ValidationPipe } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ConductMeasureReviewDto } from '../dto/conduct-measure-review.dto';
import { ConductProtectiveMeasureService } from './conduct-protective-measure.service';
import { excludeProtectiveMeasures } from './conduct-protective-measure.policy';
import { deriveMeasureState } from './conduct-measure-review.policy';

/**
 * US-60.2: emergency protective measures are not punishment. After an
 * independent review the escalation list reflects the latest decision, and a
 * measure never appears in finding or sanction lists.
 */
const TENANT = 'tenant-1';
const ORG = 'org-1';
const REVIEWER = 'reviewer-1';
const NOW = new Date('2026-11-12T10:00:00.000Z');
const hours = (h: number) => new Date(NOW.getTime() + h * 3600_000);

function measure(id: string, reviewBy: Date, expiresAt: Date) {
  return {
    id,
    tenant_id: TENANT,
    organization_id: ORG,
    intent_id: `i-${id}`,
    request_digest: 'd'.repeat(64),
    action: 'monitoring',
    safety_authority_id: 'authority-1',
    created_by: 'author-1',
    created_at: hours(-72),
    review_by: reviewBy,
    expires_at: expiresAt,
  };
}

function review(measureId: string, decision: string, extra: object = {}) {
  return {
    measure_id: measureId,
    decision,
    new_review_by: null,
    new_expires_at: null,
    reviewed_at: hours(-1),
    ...extra,
  };
}

function prismaWith(opts: {
  unreviewed: object[];
  reviewed: object[];
  reviews: object[];
  schools?: string[];
}) {
  const schools = opts.schools ?? [ORG];
  return {
    conduct_safety_assignments: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          schools.map((organization_id) => ({ organization_id })),
        ),
    },
    conduct_protective_measures: {
      findMany: jest.fn(
        async ({
          where,
        }: {
          where: { conduct_measure_reviews?: { none?: object; some?: object } };
        }) =>
          where.conduct_measure_reviews?.some ? opts.reviewed : opts.unreviewed,
      ),
    },
    conduct_measure_reviews: {
      findMany: jest.fn(async ({ where }: { where: { decision?: string } }) =>
        opts.reviews.filter(
          (r) =>
            where.decision === undefined ||
            (r as { decision: string }).decision === where.decision,
        ),
      ),
    },
  };
}

function svc(prisma: object) {
  return new ConductProtectiveMeasureService(
    prisma as unknown as PrismaService,
  );
}

describe('US-60.2 protective measures after independent review', () => {
  it('US-60.2: overdue unreviewed still escalates', async () => {
    const overdue = measure('pm-overdue', hours(-2), hours(10));
    const prisma = prismaWith({
      unreviewed: [overdue],
      reviewed: [],
      reviews: [],
    });
    const out = await svc(prisma).escalations(TENANT, REVIEWER, NOW);
    expect(out.map((m) => [m.id, m.status])).toEqual([
      ['pm-overdue', 'review_overdue'],
    ]);
    expect(prisma.conduct_protective_measures.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: { in: [ORG] },
        }),
      }),
    );
  });

  it('US-60.2: end removes it from escalations', async () => {
    // The reviewed query excludes ended measures at the database; even when a
    // row slips through, its derived state is ended and it is filtered out.
    const ended = measure('pm-ended', hours(-5), hours(-1));
    const prisma = prismaWith({
      unreviewed: [],
      reviewed: [ended],
      reviews: [review('pm-ended', 'end')],
    });
    expect(await svc(prisma).escalations(TENANT, REVIEWER, NOW)).toEqual([]);
  });

  it('US-60.2: an extended measure uses the new review-by and expiry', async () => {
    const extended = measure('pm-ext', hours(-5), hours(5));
    const prisma = prismaWith({
      unreviewed: [],
      reviewed: [extended],
      reviews: [
        review('pm-ext', 'extend', {
          new_review_by: hours(24),
          new_expires_at: hours(48),
        }),
      ],
    });
    expect(await svc(prisma).escalations(TENANT, REVIEWER, NOW)).toEqual([]);

    const lapsed = prismaWith({
      unreviewed: [],
      reviewed: [extended],
      reviews: [
        review('pm-ext', 'extend', {
          new_review_by: hours(-3),
          new_expires_at: hours(48),
          reviewed_at: hours(-30),
        }),
      ],
    });
    const out = await svc(lapsed).escalations(TENANT, REVIEWER, NOW);
    expect(out[0]).toMatchObject({
      id: 'pm-ext',
      status: 'review_overdue',
      review_by: hours(-3).toISOString(),
    });
  });

  it('US-60.2: a continued measure falls due again at its expiry', () => {
    const state = deriveMeasureState(
      { review_by: hours(-2), expires_at: hours(6) },
      review('pm-1', 'continue'),
      null,
    );
    expect(state).toMatchObject({
      ended: false,
      reviewBy: hours(6),
      expiresAt: hours(6),
    });
  });

  it('US-60.2: escalations are refused without safety authority (deny by default)', async () => {
    const prisma = prismaWith({
      unreviewed: [],
      reviewed: [],
      reviews: [],
      schools: [],
    });
    await expect(
      svc(prisma).escalations(TENANT, REVIEWER, NOW),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('US-60.2: measures never appear in finding or sanction lists', () => {
    const list = excludeProtectiveMeasures([
      { id: 'f-1', kind: 'finding' },
      { id: 'pm-1', kind: 'protective_measure' },
      { id: 's-1', kind: 'sanction' },
    ]);
    expect(list.map((r) => r.id)).toEqual(['f-1', 's-1']);
  });

  it('US-60.2: the review body refuses tenant, finding and sanction fields', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    for (const extra of [
      { tenant_id: TENANT },
      { finding: 'responsible' },
      { sanction_type: 'suspension' },
    ]) {
      await expect(
        pipe.transform(
          {
            intent_id: '11111111-1111-4111-8111-111111111111',
            decision: 'end',
            reason_code: 'risk_resolved',
            ...extra,
          },
          { type: 'body', metatype: ConductMeasureReviewDto },
        ),
      ).rejects.toMatchObject({ status: 400 });
    }
  });
});
