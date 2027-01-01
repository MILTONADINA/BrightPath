import { BadRequestException } from '@nestjs/common';
import { pageOf } from '../attendance/attendance-page.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  type AssignmentSchool,
  assignmentTargetNames,
  staffRowNames,
} from './assignment-names.helper';
import type { AssignmentOptionsQueryDto } from './dto/assignment-options.dto';

export type AssignmentOptionArea = 'dormitory' | 'employment';

const invalid = () =>
  new BadRequestException({ code: 'ASSIGNMENT_DECISION_INVALID' });

/**
 * What a decision may name: live rows of one school only, one keyset page. The
 * caller has already been checked as the school-named approver of the family.
 * `value` is the id a decision sends; `id` is the row the page is keyed by.
 */
export async function assignmentOptions(
  prisma: PrismaService,
  school: AssignmentSchool,
  area: AssignmentOptionArea,
  query: AssignmentOptionsQueryDto,
) {
  const where = {
    tenant_id: school.tenantId,
    organization_id: school.schoolId,
  };
  const page = {
    orderBy: { id: 'asc' as const },
    ...(query.after ? { cursor: { id: query.after }, skip: 1 } : {}),
  };
  const take = query.limit + 1;
  const done = (items: { id: string; value: string; label: string }[]) =>
    pageOf(items, query.limit, (item) => item.id);
  if (area === 'dormitory' && query.kind === 'dormitory') {
    const rows = await prisma.dormitories.findMany({
      where: { ...where, is_active: true },
      ...page,
      take,
      select: { id: true, name: true },
    });
    return done(rows.map((r) => ({ id: r.id, value: r.id, label: r.name })));
  }
  if (area === 'dormitory' && query.kind === 'staff') {
    const rows = await prisma.staff.findMany({
      where: { ...where, deleted_at: null },
      ...page,
      take,
      select: { id: true, user_id: true, staff_number: true },
    });
    const names = await staffRowNames(prisma, school, rows);
    return done(
      rows.map((r) => ({
        id: r.id,
        value: r.user_id,
        label: `${names.get(r.id)!} (${r.staff_number})`,
      })),
    );
  }
  if (area !== 'employment') throw invalid();
  if (query.kind === 'employment') {
    const rows = await prisma.hr_employments.findMany({
      where,
      ...page,
      take,
      select: { id: true, staff_id: true, status: true },
    });
    const staff = await prisma.staff.findMany({
      where: {
        ...where,
        id: { in: rows.map((r) => r.staff_id) },
        deleted_at: null,
      },
      select: { id: true, user_id: true, staff_number: true },
      take,
    });
    const names = await staffRowNames(prisma, school, staff);
    return done(
      rows.map((r) => ({
        id: r.id,
        value: r.id,
        label: `${names.get(r.staff_id) ?? 'No longer staff'}, ${r.status}`,
      })),
    );
  }
  return done(await targetOptions(prisma, school, query, take, page));
}

/** Only what the server would accept for the chosen employment. */
async function targetOptions(
  prisma: PrismaService,
  school: AssignmentSchool,
  query: AssignmentOptionsQueryDto,
  take: number,
  page: { orderBy: { id: 'asc' }; cursor?: { id: string }; skip?: number },
) {
  const where = {
    tenant_id: school.tenantId,
    organization_id: school.schoolId,
  };
  if (!query.employment_id) throw invalid();
  const employment = await prisma.hr_employments.findFirst({
    where: { ...where, id: query.employment_id },
    select: { staff_id: true },
  });
  const staff =
    employment &&
    (await prisma.staff.findFirst({
      where: { ...where, id: employment.staff_id, deleted_at: null },
      select: { id: true, user_id: true },
    }));
  if (!staff) return [];
  let ids: { id: string }[];
  if (query.kind === 'department') {
    ids = await prisma.departments.findMany({
      where: {
        ...where,
        is_active: true,
        staff_departments: {
          some: {
            tenant_id: school.tenantId,
            staff_id: staff.id,
            left_at: null,
          },
        },
      },
      ...page,
      take,
      select: { id: true },
    });
  } else if (query.kind === 'class') {
    ids = await prisma.classes.findMany({
      where: { ...where, class_teacher_id: staff.id, is_active: true },
      ...page,
      take,
      select: { id: true },
    });
  } else if (query.kind === 'subject') {
    ids = await prisma.subject_assignments.findMany({
      where: {
        tenant_id: school.tenantId,
        teacher_user_id: staff.user_id,
        is_active: true,
        classes: { ...where, is_active: true },
        subjects: { tenant_id: school.tenantId, is_active: true },
      },
      ...page,
      take,
      select: { id: true },
    });
  } else throw invalid();
  const names = await assignmentTargetNames(
    prisma,
    school,
    ids.map((r) => ({ kind: query.kind, target_id: r.id })),
  );
  return ids.map((r) => ({
    id: r.id,
    value: r.id,
    label: names.get(r.id) ?? 'Unnamed',
  }));
}
