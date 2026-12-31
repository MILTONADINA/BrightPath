import type { Prisma } from '@prisma/client';
import { parseEffectiveDate } from '../common/graph-locale-policy-policy-helper';
import {
  resolveTenantTimezone,
  tenantCalendarDate,
} from '../common/tenant-timezone.util';
import type { PrismaService } from '../prisma/prisma.service';
import { toPage } from './dto/locale-policy-common.dto';
import type { LocalePolicyLevelStructureDto } from './dto/locale-policy-level-structure.dto';
import type {
  LocalePolicySubjectInForcePageDto,
  LocalePolicySubjectPageDto,
} from './dto/locale-policy-subject.dto';
import {
  calendarDayUtc,
  STRUCTURE_INCLUDE,
  toStructureDto,
} from './locale-policy-level-structure.helper';
import { throwIfRefused } from './locale-policy-request';
import { toSubjectDto } from './locale-policy-subject.helper';

type Tx = Prisma.TransactionClient;

/**
 * A version window covers school date D when it has started on or before D and
 * has not ended on D (effective_to is exclusive). The same rule for level
 * structures and subject versions, so both reads agree (BP-GLOBAL-AC-006).
 */
function inForceOn(day: Date) {
  return {
    effective_from: { lte: day },
    OR: [{ effective_to: null }, { effective_to: { gt: day } }],
  };
}

/**
 * The level structure version in force on the school date. Tenant AND school
 * predicates; at most one version can be in force, so the latest start wins.
 */
export async function levelStructureInForce(
  db: Pick<Tx, 'academic_level_structures'>,
  tenantId: string,
  organizationId: string,
  onDate: string,
): Promise<LocalePolicyLevelStructureDto | null> {
  const row = await db.academic_level_structures.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      ...inForceOn(calendarDayUtc(onDate)),
    },
    orderBy: { effective_from: 'desc' },
    include: STRUCTURE_INCLUDE,
  });
  return row ? toStructureDto(row) : null;
}

/**
 * A subject version covers school date D when it has started on or before D and
 * ends after D. An ACTIVE version with no end is open. A version that is not
 * active must carry an end date: a legacy archived row whose end the backfill
 * could not record (20261130200500) has no recorded window, so it is in force on
 * no date rather than forever.
 */
function subjectInForceOn(day: Date) {
  return {
    effective_from: { lte: day },
    OR: [
      { status: 'active', effective_to: null },
      { effective_to: { gt: day } },
    ],
  };
}

/**
 * Subject versions in force on the school date, keyset by id, max 100 per page.
 * Each subject identity contributes at most one version. Tenant AND school
 * predicates on every query.
 */
export async function subjectsInForce(
  db: Pick<Tx, 'academic_subject_versions'>,
  scope: { tenantId: string; organizationId: string },
  onDate: string,
  limit: number,
  after: string | undefined,
): Promise<Omit<LocalePolicySubjectPageDto, 'pagination'>> {
  const take = Math.min(limit, 100);
  const rows = await db.academic_subject_versions.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      ...subjectInForceOn(calendarDayUtc(onDate)),
      ...(after ? { id: { gt: after } } : {}),
    },
    orderBy: { id: 'asc' },
    take: take + 1,
  });
  const page = toPage(rows, take);
  return {
    data: page.data.map(toSubjectDto),
    meta: page.meta,
    pagination: 'LIVE_KEYSET' as const,
  };
}

/**
 * The end date an archive writes: the client's school date when given (validated
 * as a calendar date), else the school date of this request in the tenant zone.
 */
export async function archiveEndDate(
  prisma: Pick<PrismaService, 'tenants'>,
  tenantId: string,
  requested: string | undefined,
  now: Date,
): Promise<string> {
  if (requested) return throwIfRefused(parseEffectiveDate(requested));
  return tenantCalendarDate(await resolveTenantTimezone(prisma, tenantId), now);
}

/**
 * BP-GLOBAL-AC-006: the subject versions in force on the SCHOOL's calendar date,
 * the date derived in the tenant's zone from `now` (never the server's zone).
 */
export async function subjectsInForceToday(
  prisma: Pick<PrismaService, 'tenants' | 'academic_subject_versions'>,
  tenantId: string,
  organizationId: string,
  limit: number,
  after: string | undefined,
  now: Date,
): Promise<LocalePolicySubjectInForcePageDto> {
  const onDate = tenantCalendarDate(
    await resolveTenantTimezone(prisma, tenantId),
    now,
  );
  const page = await subjectsInForce(
    prisma,
    { tenantId, organizationId },
    onDate,
    limit,
    after,
  );
  return { on_date: onDate, ...page };
}
