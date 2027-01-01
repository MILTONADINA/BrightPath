/**
 * Feature 89 FR-021.6: the drafts of one school and what may be drafted. Every
 * read names the tenant and the school.
 */
import { NotFoundException } from '@nestjs/common';
import type { course_offering_drafts } from '@prisma/client';
import {
  OFFERING_UNIVERSITY_COURSE,
  offeringCourse,
} from '../common/offering-course.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { OfferingSchoolQueryDto } from './dto/tertiary-offering-draft.dto';
import {
  pageArgs,
  pageOf,
} from './university-offering-section-mapping-choices.helper';

/** The acting school only narrows the schools the grant holds. */
export function actingSchool(
  held: readonly string[],
  organizationId: string,
): string {
  if (!held.includes(organizationId)) throw new NotFoundException('Not found');
  return organizationId;
}

export const coursesOfSchool = (tenantId: string, org: string) => ({
  tenant_id: tenantId,
  retired_at: null,
  academic_departments: {
    tenant_id: tenantId,
    faculties: { tenant_id: tenantId, organization_id: org },
  },
});

/** Stored offerings a holder of this school may still give a course. */
export const unlinkedOfferings = (tenantId: string, org: string) => ({
  tenant_id: tenantId,
  university_course_id: null,
  published_at: null,
  OR: [{ organization_id: org }, { organization_id: null }],
});

export async function draftViews(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  rows: course_offering_drafts[],
) {
  if (rows.length === 0) return [];
  const courses = await prisma.university_courses.findMany({
    where: {
      tenant_id: tenantId,
      id: { in: rows.map((row) => row.university_course_id) },
    },
    select: { id: true, code: true, name: true },
    take: rows.length,
  });
  const years = await prisma.academic_years.findMany({
    where: {
      tenant_id: tenantId,
      id: { in: rows.map((row) => row.academic_year_id) },
    },
    select: { id: true, name: true },
    take: rows.length,
  });
  const courseNames = new Map(
    courses.map((c) => [c.id, `${c.code} ${c.name}`]),
  );
  const yearNames = new Map(years.map((y) => [y.id, y.name]));
  return rows.map((row) => ({
    id: row.id,
    label: `${courseNames.get(row.university_course_id) ?? row.university_course_id}, ${yearNames.get(row.academic_year_id) ?? row.academic_year_id}, semester ${row.semester}`,
    state: row.state,
    revision: row.revision,
    written_by_me: row.editor_ids.includes(userId),
    university_course_id: row.university_course_id,
    academic_year_id: row.academic_year_id,
    semester: row.semester,
    target_offering_id: row.target_offering_id,
    offering_id: row.offering_id,
  }));
}

export async function openDrafts(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  org: string,
  query: OfferingSchoolQueryDto,
) {
  const { limit, args } = pageArgs(query);
  const rows = await prisma.course_offering_drafts.findMany({
    where: { tenant_id: tenantId, organization_id: org, state: 'draft' },
    ...args,
    take: limit + 1,
  });
  const views = await draftViews(
    prisma,
    tenantId,
    userId,
    rows.slice(0, limit),
  );
  return pageOf(rows, limit, () => views);
}

export async function courseChoices(
  prisma: PrismaService,
  tenantId: string,
  org: string,
  query: OfferingSchoolQueryDto,
) {
  const { limit, args } = pageArgs(query);
  const rows = await prisma.university_courses.findMany({
    where: coursesOfSchool(tenantId, org),
    select: { id: true, code: true, name: true },
    ...args,
    take: limit + 1,
  });
  return pageOf(rows, limit, (page) =>
    page.map((row) => ({ id: row.id, label: `${row.code} ${row.name}` })),
  );
}

export async function yearChoices(
  prisma: PrismaService,
  tenantId: string,
  query: OfferingSchoolQueryDto,
) {
  const { limit, args } = pageArgs(query);
  const rows = await prisma.academic_years.findMany({
    where: { tenant_id: tenantId },
    select: { id: true, name: true },
    ...args,
    take: limit + 1,
  });
  return pageOf(rows, limit, (page) =>
    page.map((row) => ({ id: row.id, label: row.name })),
  );
}

export async function unlinkedChoices(
  prisma: PrismaService,
  tenantId: string,
  org: string,
  query: OfferingSchoolQueryDto,
) {
  const { limit, args } = pageArgs(query);
  const rows = await prisma.course_offerings.findMany({
    where: unlinkedOfferings(tenantId, org),
    select: {
      id: true,
      semester: true,
      academic_year_id: true,
      courses: { select: { course_code: true, course_name: true } },
      university_courses: OFFERING_UNIVERSITY_COURSE,
      academic_years: { select: { name: true } },
    },
    ...args,
    take: limit + 1,
  });
  return pageOf(rows, limit, (page) =>
    page.map((row) => ({
      id: row.id,
      academic_year_id: row.academic_year_id,
      semester: row.semester,
      label: `${offeringCourse(row).course_code} ${offeringCourse(row).course_name}, ${row.academic_years.name}, semester ${row.semester}`,
    })),
  );
}
