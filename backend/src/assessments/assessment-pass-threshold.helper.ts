import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * INV-TRUTH-021 / INV-TRUTH-040: the pass threshold of an assessment is the
 * assessment's own `passing_marks` (absolute marks, Decimal(5,2)), else the
 * school pass mark (`resolveSchoolPassMark`). With neither, the threshold is
 * "not configured" and NO pass/fail statistic is produced; a private 50%
 * default is never invented.
 */
export type PassThreshold =
  { configured: true; marks: number } | { configured: false };

export function resolvePassThreshold(
  passingMarks: Prisma.Decimal | number | string | null | undefined,
): PassThreshold {
  if (passingMarks === null || passingMarks === undefined) {
    return { configured: false };
  }
  const marks =
    typeof passingMarks === 'object'
      ? passingMarks.toNumber()
      : Number(passingMarks);
  if (!Number.isFinite(marks) || marks < 0) return { configured: false };
  return { configured: true, marks };
}

type Numeric = Prisma.Decimal | number | string | null | undefined;

const toNumber = (value: Numeric): number | null => {
  if (value === null || value === undefined) return null;
  const n = typeof value === 'object' ? value.toNumber() : Number(value);
  return Number.isFinite(n) ? n : null;
};

export type SchoolPassMark =
  { configured: true; percent: number } | { configured: false };

/**
 * THE school pass mark (CTO 2026-11-29): `grading_systems.passing_score` of the
 * tenant's system that is BOTH `is_default` and `is_active`, read on the
 * system's own `min_score`..`max_score` scale and returned as a percentage.
 * No such system, more than one, a null score, or a score outside a valid
 * scale is "not configured" (never 50%). The model carries `organization_id`
 * (the school, nullable = tenant-wide): with a school given, only a tenant-wide
 * system or that school's own system is eligible; a sibling school's is not.
 */
export async function resolveSchoolPassMark(
  client: Pick<PrismaService, 'grading_systems'>,
  tenantId: string,
  organizationId?: string | null,
): Promise<SchoolPassMark> {
  const systems = await client.grading_systems.findMany({
    where: {
      tenant_id: tenantId,
      is_default: true,
      is_active: true,
      ...(organizationId
        ? {
            OR: [
              { organization_id: null },
              { organization_id: organizationId },
            ],
          }
        : {}),
    },
    select: { passing_score: true, min_score: true, max_score: true },
    take: 2,
  });
  if (systems.length !== 1) return { configured: false };
  const score = toNumber(systems[0].passing_score);
  const min = toNumber(systems[0].min_score);
  const max = toNumber(systems[0].max_score);
  if (score === null || min === null || max === null) {
    return { configured: false };
  }
  if (max <= min || score < min || score > max) return { configured: false };
  return { configured: true, percent: ((score - min) * 100) / (max - min) };
}

/** The assessment's own passing_marks, else the school pass mark of its maximum. */
export async function resolveAssessmentPassThreshold(
  client: Pick<PrismaService, 'grading_systems'>,
  tenantId: string,
  assessment: {
    passing_marks?: Numeric;
    max_marks?: Numeric;
    organization_id?: string | null;
  },
): Promise<PassThreshold> {
  const own = resolvePassThreshold(assessment.passing_marks);
  if (own.configured) return own;
  const maxMarks = toNumber(assessment.max_marks);
  if (maxMarks === null || maxMarks <= 0) return { configured: false };
  const school = await resolveSchoolPassMark(
    client,
    tenantId,
    assessment.organization_id,
  );
  if (!school.configured) return { configured: false };
  return { configured: true, marks: (school.percent / 100) * maxMarks };
}

export const NOT_CONFIGURED_PASS_STATISTICS = {
  passed: null,
  failed: null,
  passRate: null,
  failRate: null,
  passThreshold: null,
  passThresholdConfigured: false,
} as const;
