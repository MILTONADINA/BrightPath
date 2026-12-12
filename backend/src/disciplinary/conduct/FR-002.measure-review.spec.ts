import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import { ConductMeasureReviewDto } from '../dto/conduct-measure-review.dto';
import { ConductMeasureReviewService } from './conduct-measure-review.service';

/**
 * FR-002 (BP-BLUEPRINT-0735-001): independent review, extension or end of an
 * emergency protective measure.
 */
const TENANT = 'tenant-1';
const ORG = 'org-1';
const REVIEWER = 'reviewer-1';
const AUTHOR = 'author-1';
const AUTHORITY = 'authority-1';
const NOW = new Date('2026-11-12T10:00:00.000Z');
const hours = (h: number) => new Date(NOW.getTime() + h * 3600_000);

interface Opts {
  schools?: string[];
  measure?: object | null;
  conflict?: { conflict_declared: boolean } | null;
  reviews?: object[];
  replay?: object | null;
}

function measureRow(over: object = {}) {
  return {
    id: 'pm-1',
    tenant_id: TENANT,
    organization_id: ORG,
    behavior_incident_id: 'inc-1',
    intent_id: 'i-0',
    request_digest: 'd'.repeat(64),
    action: 'monitoring',
    safety_authority_id: AUTHORITY,
    created_by: AUTHOR,
    created_at: hours(-48),
    review_by: hours(-1),
    expires_at: hours(24),
    ...over,
  };
}

function prismaWith(opts: Opts = {}) {
  const schools = opts.schools ?? [ORG];
  const prisma = {
    conduct_safety_assignments: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          schools.map((organization_id) => ({ organization_id })),
        ),
      findFirst: jest.fn(
        async ({ where }: { where: { organization_id?: string } }) =>
          where.organization_id === undefined ||
          schools.includes(where.organization_id)
            ? { id: 'sa-1' }
            : null,
      ),
    },
    conduct_protective_measures: {
      findFirst: jest.fn(
        async ({ where }: { where: { organization_id: { in: string[] } } }) => {
          const row = opts.measure === undefined ? measureRow() : opts.measure;
          if (!row) return null;
          return where.organization_id.in.includes(
            (row as { organization_id: string }).organization_id,
          )
            ? row
            : null;
        },
      ),
    },
    conduct_conflict_checks: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.conflict === undefined
            ? { conflict_declared: false }
            : opts.conflict,
        ),
    },
    conduct_measure_reviews: {
      findFirst: jest.fn().mockResolvedValue(opts.replay ?? null),
      findMany: jest.fn(async ({ where }: { where: { decision?: string } }) =>
        (opts.reviews ?? []).filter(
          (r) =>
            where.decision === undefined ||
            (r as { decision: string }).decision === where.decision,
        ),
      ),
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: 'rev-1',
        ...data,
      })),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(prisma)),
  };
  return prisma;
}

function service(prisma: object) {
  return new ConductMeasureReviewService(prisma as unknown as PrismaService);
}

function dto(
  over: Partial<ConductMeasureReviewDto> = {},
): ConductMeasureReviewDto {
  return {
    intent_id: '11111111-1111-4111-8111-111111111111',
    decision: 'continue',
    reason_code: 'risk_reassessed',
    ...over,
  } as ConductMeasureReviewDto;
}

async function codeOf(p: Promise<unknown>): Promise<string | undefined> {
  try {
    await p;
    return undefined;
  } catch (e) {
    return e instanceof DomainException
      ? e.code
      : (e as Error).constructor.name;
  }
}

describe('FR-002 independent protective-measure review', () => {
  it('FR-002: independent reviewer required - no safety authority is refused 403 before any read of the measure', async () => {
    const prisma = prismaWith({ schools: [] });
    await expect(
      service(prisma).review(TENANT, REVIEWER, 'pm-1', dto(), NOW),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.conduct_protective_measures.findFirst).not.toHaveBeenCalled();
    expect(prisma.conduct_measure_reviews.create).not.toHaveBeenCalled();
  });

  it('FR-002: author denied - the measure author cannot review it (403 CONFLICTED)', async () => {
    const prisma = prismaWith();
    expect(
      await codeOf(service(prisma).review(TENANT, AUTHOR, 'pm-1', dto(), NOW)),
    ).toBe(ErrorCode.CONDUCT_MEASURE_REVIEW_CONFLICTED);
    expect(prisma.conduct_measure_reviews.create).not.toHaveBeenCalled();
  });

  it('FR-002: author denied - the named safety authority cannot review it either', async () => {
    const prisma = prismaWith();
    expect(
      await codeOf(
        service(prisma).review(TENANT, AUTHORITY, 'pm-1', dto(), NOW),
      ),
    ).toBe(ErrorCode.CONDUCT_MEASURE_REVIEW_CONFLICTED);
  });

  it('FR-002: independent reviewer required - a missing conflict check is refused 422', async () => {
    const prisma = prismaWith({ conflict: null });
    await expect(
      service(prisma).review(TENANT, REVIEWER, 'pm-1', dto(), NOW),
    ).rejects.toMatchObject({
      status: 422,
    });
    expect(prisma.conduct_conflict_checks.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          role: 'protective_reviewer',
          tenant_id: TENANT,
        }),
      }),
    );
    expect(prisma.conduct_measure_reviews.create).not.toHaveBeenCalled();
  });

  it('FR-002: extend bounds - review-by must be in the future and before the new expiry', async () => {
    const prisma = prismaWith();
    const past = dto({
      decision: 'extend',
      new_review_by: hours(-1).toISOString(),
      new_expires_at: hours(48).toISOString(),
    });
    const inverted = dto({
      decision: 'extend',
      new_review_by: hours(48).toISOString(),
      new_expires_at: hours(24).toISOString(),
    });
    const missing = dto({ decision: 'extend' });
    for (const body of [past, inverted, missing]) {
      expect(
        await codeOf(
          service(prisma).review(TENANT, REVIEWER, 'pm-1', body, NOW),
        ),
      ).toBe(ErrorCode.CONDUCT_MEASURE_REVIEW_WINDOW_INVALID);
    }
    expect(prisma.conduct_measure_reviews.create).not.toHaveBeenCalled();
  });

  it('FR-002: extend bounds - a valid extension stores both instants with an audit row in one transaction', async () => {
    const prisma = prismaWith();
    const body = dto({
      decision: 'extend',
      new_review_by: hours(24).toISOString(),
      new_expires_at: hours(72).toISOString(),
    });
    const out = await service(prisma).review(
      TENANT,
      REVIEWER,
      'pm-1',
      body,
      NOW,
    );
    expect(out).toMatchObject({
      decision: 'extend',
      replayed: false,
      new_review_by: hours(24).toISOString(),
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.conduct_measure_reviews.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          reviewer_id: REVIEWER,
        }),
      }),
    );
    expect(prisma.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'conduct.protective_measure.review.extend',
        }),
      }),
    );
  });

  it('FR-002: continue or end carry no new window', async () => {
    const prisma = prismaWith();
    const body = dto({
      decision: 'end',
      new_review_by: hours(24).toISOString(),
    });
    expect(
      await codeOf(service(prisma).review(TENANT, REVIEWER, 'pm-1', body, NOW)),
    ).toBe(ErrorCode.CONDUCT_MEASURE_REVIEW_WINDOW_INVALID);
  });

  it('FR-002: an ended measure cannot be reviewed again (409)', async () => {
    const prisma = prismaWith({
      reviews: [
        {
          measure_id: 'pm-1',
          decision: 'end',
          new_review_by: null,
          new_expires_at: null,
          reviewed_at: hours(-2),
        },
      ],
    });
    expect(
      await codeOf(
        service(prisma).review(TENANT, REVIEWER, 'pm-1', dto(), NOW),
      ),
    ).toBe(ErrorCode.CONDUCT_MEASURE_REVIEW_ENDED);
  });

  it('FR-002: an expired measure may only be ended', async () => {
    const prisma = prismaWith({
      measure: measureRow({ review_by: hours(-10), expires_at: hours(-1) }),
    });
    expect(
      await codeOf(
        service(prisma).review(TENANT, REVIEWER, 'pm-1', dto(), NOW),
      ),
    ).toBe(ErrorCode.CONDUCT_MEASURE_REVIEW_EXPIRED);
    const ended = await service(prisma).review(
      TENANT,
      REVIEWER,
      'pm-1',
      dto({ decision: 'end' }),
      NOW,
    );
    expect(ended.decision).toBe('end');
  });

  it('FR-002: replay - the same intent and body returns the same review without a write', async () => {
    const first = prismaWith();
    const created = await service(first).review(
      TENANT,
      REVIEWER,
      'pm-1',
      dto(),
      NOW,
    );
    const stored = first.conduct_measure_reviews.create.mock.calls[0][0]
      .data as object;
    const prisma = prismaWith({ replay: { id: created.id, ...stored } });
    const again = await service(prisma).review(
      TENANT,
      REVIEWER,
      'pm-1',
      dto(),
      NOW,
    );
    expect(again).toMatchObject({ id: created.id, replayed: true });
    expect(prisma.conduct_measure_reviews.create).not.toHaveBeenCalled();
  });

  it('FR-002: replay - the same intent with a different body is IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST', async () => {
    const first = prismaWith();
    await service(first).review(TENANT, REVIEWER, 'pm-1', dto(), NOW);
    const stored = first.conduct_measure_reviews.create.mock.calls[0][0]
      .data as object;
    const prisma = prismaWith({ replay: { id: 'rev-1', ...stored } });
    expect(
      await codeOf(
        service(prisma).review(
          TENANT,
          REVIEWER,
          'pm-1',
          dto({ decision: 'end' }),
          NOW,
        ),
      ),
    ).toBe(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST);
  });

  it('FR-002: cross-school 404 - a measure outside the reviewer safety schools is not found', async () => {
    const prisma = prismaWith({ schools: ['org-2'], measure: measureRow() });
    await expect(
      service(prisma).review(TENANT, REVIEWER, 'pm-1', dto(), NOW),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.conduct_protective_measures.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'pm-1',
        tenant_id: TENANT,
        organization_id: { in: ['org-2'] },
      },
    });
  });
});
