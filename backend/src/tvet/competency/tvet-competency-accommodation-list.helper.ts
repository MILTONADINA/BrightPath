import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import type { TvetCompetencyAccommodationListQueryDto } from '../dto/tvet-competency-versions.dto';
import type { TvetCompetencySchool } from './tvet-competency-scope';

const SELECT = {
  id: true,
  student_id: true,
  unit_version_id: true,
  rule_version_id: true,
  accommodation_key: true,
  approved_by: true,
  approval_reference: true,
  withdrawn: true,
  supersedes: true,
  created_at: true,
} as const;

/** One live keyset page (at most 100), newest first, without the request digest. */
export async function listTvetAccommodationPage(
  prisma: PrismaService,
  school: TvetCompetencySchool,
  query: TvetCompetencyAccommodationListQueryDto,
) {
  const limit = Math.min(query.limit ?? 50, 100);
  const where = {
    tenant_id: school.tenantId,
    organization_id: school.organizationId,
    student_id: query.student_id,
    unit_version_id: query.unit_version_id,
  };
  // A cursor outside this learner, unit version or school is refused.
  if (query.cursor) {
    const anchor = await prisma.competency_accommodations.findFirst({
      where: { ...where, id: query.cursor },
      select: { id: true },
    });
    if (!anchor) throw new NotFoundException('Not found');
  }
  const rows = await prisma.competency_accommodations.findMany({
    where,
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    select: SELECT,
  });
  const data = rows.slice(0, limit);
  return {
    data,
    pagination: 'LIVE_KEYSET' as const,
    limit,
    next_cursor: rows.length > limit ? data[data.length - 1].id : null,
  };
}
