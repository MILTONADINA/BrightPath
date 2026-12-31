/**
 * Feature 31 FR-001.c: the active sections of the resolved school with their
 * class teacher. The cursor is bound to the caller, tenant and school.
 */
import type { PrismaService } from '../prisma/prisma.service';
import {
  decodeListCursorId,
  encodeListCursor,
} from '../common/bound-list-cursor.helper';
import {
  schoolSectionWhere,
  type ClassTeacherActor,
} from './class-teacher-write.helper';
import type {
  ClassTeacherListQueryDto,
  ClassTeacherPageDto,
} from './dto/class-teacher.dto';

const DEFAULT_PAGE = 50;

export async function listClassTeachers(
  prisma: PrismaService,
  { tenantId, organizationId, actorId }: ClassTeacherActor,
  query: ClassTeacherListQueryDto,
): Promise<ClassTeacherPageDto> {
  const binding = {
    endpoint: 'GET /academic/class-teachers',
    keyKind: 'id' as const,
    filter: { actor: actorId },
    tenantId,
    schoolIds: [organizationId],
  };
  const limit = query.limit ?? DEFAULT_PAGE;
  const after = decodeListCursorId(query.cursor, binding);
  const rows = await prisma.class_sections.findMany({
    where: {
      AND: [
        schoolSectionWhere(tenantId, organizationId),
        after ? { id: { gt: after } } : {},
      ],
      tenant_id: tenantId,
    },
    select: {
      id: true,
      name: true,
      class_teacher_id: true,
      classes: {
        select: { name: true, academic_years: { select: { name: true } } },
      },
      programs: { select: { program_name: true } },
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const page = rows.slice(0, limit);
  const names = await teacherNames(
    prisma,
    tenantId,
    organizationId,
    page.flatMap((row) => row.class_teacher_id ?? []),
  );
  const hasMore = rows.length > limit;
  return {
    pagination: 'LIVE_KEYSET' as const,
    data: page.map((row) => ({
      section_id: row.id,
      section_name: row.name,
      class_name: row.classes?.name ?? row.programs?.program_name ?? null,
      academic_year_name: row.classes?.academic_years?.name ?? null,
      teacher: row.class_teacher_id
        ? {
            staff_id: row.class_teacher_id,
            display_name: names.get(row.class_teacher_id) ?? null,
          }
        : null,
    })),
    meta: {
      limit,
      hasMore,
      nextCursor: hasMore
        ? encodeListCursor(page[page.length - 1].id, binding)
        : null,
    },
  };
}

/** Names of this school's staff rows; a teacher from elsewhere stays unnamed. */
async function teacherNames(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  staffIds: string[],
): Promise<Map<string, string | null>> {
  if (staffIds.length === 0) return new Map();
  const staff = await prisma.staff.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      id: { in: staffIds },
    },
    select: { id: true, profile_id: true },
    take: staffIds.length,
  });
  const profiles = await prisma.profiles.findMany({
    where: {
      tenant_id: tenantId,
      id: { in: staff.flatMap((row) => row.profile_id ?? []) },
    },
    select: { id: true, full_name: true },
    take: staffIds.length,
  });
  const byProfile = new Map(profiles.map((row) => [row.id, row.full_name]));
  return new Map(
    staff.map((row) => [
      row.id,
      (row.profile_id && byProfile.get(row.profile_id)) || null,
    ]),
  );
}
