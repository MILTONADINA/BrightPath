/** Feature 96 FR-013: what a link route answers, its refusals and one school's page. */
import { ConflictException } from '@nestjs/common';
import { isStaffMemberOfSchool } from '../auth/role-grants/school-capability-holding.helper';
import { callerCursorArgs } from '../common/keyset-pagination.helper';
import type { PrismaService } from '../prisma/prisma.service';

/** The link without its tenant. */
export const LINK_VIEW = {
  id: true,
  organization_id: true,
  cohort_version_id: true,
  class_section_id: true,
  version_no: true,
  status: true,
  drafted_by: true,
  drafted_at: true,
  published_by: true,
  published_at: true,
  ended_by: true,
  ended_at: true,
  end_reason: true,
} as const;

export const LIST_MAX = 100;

/** Keyset-paged by id, with the tenant and school predicates on the query. */
export async function sectionLinkPage(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  query: { cursor?: string; limit?: number },
) {
  const limit = Math.min(query.limit ?? 50, LIST_MAX);
  const rows = await prisma.cohort_section_link_versions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: LINK_VIEW,
    orderBy: { id: 'asc' },
    take: limit + 1,
    // API-PAGE-AC-002: refused unless the row is in this query's own where.
    ...callerCursorArgs(query.cursor),
  });
  const page = keysetPage(rows, limit);
  const offered = await publishableIds(
    prisma,
    { tenant_id: tenantId, organization_id: organizationId },
    page.data,
  );
  const named = await withNames(prisma, tenantId, organizationId, page.data);
  return {
    ...page,
    data: named.map((row) => ({ ...row, publishable: offered.has(row.id) })),
  };
}

/** The drafts that are the newest version of their cohort: the only ones to publish. */
async function publishableIds(
  prisma: PrismaService,
  school: { tenant_id: string; organization_id: string },
  rows: {
    id: string;
    status: string;
    cohort_version_id: string;
    version_no: number;
  }[],
): Promise<Set<string>> {
  const drafts = rows.filter((row) => row.status === 'draft');
  if (drafts.length === 0) return new Set();
  const newest = await prisma.cohort_section_link_versions.groupBy({
    by: ['cohort_version_id'],
    where: {
      ...school,
      cohort_version_id: { in: drafts.map((row) => row.cohort_version_id) },
    },
    _max: { version_no: true },
  });
  const top = new Map(
    newest.map((row) => [row.cohort_version_id, row._max.version_no]),
  );
  return new Set(
    drafts
      .filter((row) => top.get(row.cohort_version_id) === row.version_no)
      .map((row) => row.id),
  );
}

/** A page of at most `limit` rows read with one look-ahead row (LIVE_KEYSET). */
export function keysetPage<T extends { id: string }>(rows: T[], limit: number) {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  return {
    data,
    meta: {
      limit,
      hasMore,
      nextCursor: hasMore ? data[data.length - 1].id : null,
    },
    pagination: 'LIVE_KEYSET' as const,
  };
}

/** The cohort, section and ender names of a page, read for this school only. */
async function withNames<
  T extends {
    cohort_version_id: string;
    class_section_id: string;
    ended_by?: string | null;
  },
>(prisma: PrismaService, tenantId: string, organizationId: string, rows: T[]) {
  if (rows.length === 0) return [];
  const school = { tenant_id: tenantId, organization_id: organizationId };
  const cohorts = await prisma.academic_cohort_versions.findMany({
    where: { ...school, id: { in: rows.map((r) => r.cohort_version_id) } },
    select: { id: true, name: true },
    take: rows.length,
  });
  const sections = await prisma.class_sections.findMany({
    where: {
      tenant_id: tenantId,
      id: { in: rows.map((r) => r.class_section_id) },
      classes: school,
    },
    select: { id: true, name: true },
    take: rows.length,
  });
  // A name is read only for a person this school may read today.
  const enderIds: string[] = [];
  for (const id of new Set(
    rows.flatMap((r) => (r.ended_by ? [r.ended_by] : [])),
  ))
    if (
      await isStaffMemberOfSchool(
        tenantId,
        organizationId,
        id,
        new Date(),
        prisma,
      )
    )
      enderIds.push(id);
  const enders = enderIds.length
    ? await prisma.profiles.findMany({
        where: { tenant_id: tenantId, id: { in: enderIds } },
        select: { id: true, full_name: true },
        take: enderIds.length,
      })
    : [];
  const nameOf = (found: { id: string; name: string }[], id: string) =>
    found.find((row) => row.id === id)?.name ?? null;
  return rows.map((row) => ({
    ...row,
    cohort_name: nameOf(cohorts, row.cohort_version_id),
    class_section_name: nameOf(sections, row.class_section_id),
    ended_by_name:
      enders.find((person) => person.id === row.ended_by)?.full_name ?? null,
  }));
}

export function refused(code: string, message: string) {
  return new ConflictException({ code, message });
}

/** The database owns the same-school, same-academic-year rule. */
export function mapTargetError(error: unknown): unknown {
  return error instanceof Error &&
    error.message.includes('enrolment.section_link_target_invalid')
    ? refused(
        'ENROLMENT_SECTION_LINK_TARGET_INVALID',
        'The class section is not in this school and academic year',
      )
    : error;
}
