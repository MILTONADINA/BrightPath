/** Feature 96 FR-013: what a link route answers, its refusals and one school's page. */
import { ConflictException } from '@nestjs/common';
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
} as const;

const LIST_MAX = 100;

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
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
    },
    select: LINK_VIEW,
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  return {
    data,
    meta: {
      limit,
      hasMore,
      nextCursor: hasMore ? data[data.length - 1].id : null,
    },
  };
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
