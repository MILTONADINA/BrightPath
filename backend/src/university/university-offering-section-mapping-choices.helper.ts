import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  MAPPING_PAGE_MAX,
  type MappingPageQueryDto,
} from './dto/tertiary-offering-section-mapping.dto';
import {
  OFFERING_UNIVERSITY_COURSE,
  offeringCourse,
} from '../common/offering-course.helper';

/**
 * Feature 89 FR-021.3: what may be mapped, and the names shown for it. Every
 * read names the tenant and the school.
 */
export const offeringsOfSchool = (
  tenantId: string,
  org: string,
): Prisma.course_offeringsWhereInput => ({
  tenant_id: tenantId,
  organization_id: org,
  is_active: true,
  published_at: { not: null },
});

/** A class section belongs to a school through its class or its programme. */
export const sectionsOfSchool = (
  tenantId: string,
  org: string,
): Prisma.class_sectionsWhereInput => ({
  tenant_id: tenantId,
  is_active: true,
  OR: [
    { classes: { organization_id: org } },
    { programs: { organization_id: org } },
  ],
});

const OFFERING_LABEL = {
  id: true,
  semester: true,
  courses: { select: { course_code: true, course_name: true } },
  university_courses: OFFERING_UNIVERSITY_COURSE,
  academic_years: { select: { name: true } },
} as const;

type OfferingRow = Prisma.course_offeringsGetPayload<{
  select: typeof OFFERING_LABEL;
}>;

const offeringLabel = (row: OfferingRow) =>
  `${offeringCourse(row).course_code} ${offeringCourse(row).course_name}, ${row.academic_years.name}, semester ${row.semester}`;

/** One keyset page: callers take one past `limit`, and the extra row only signals more. */
export function pageArgs(query: MappingPageQueryDto) {
  return {
    limit: query.limit ?? MAPPING_PAGE_MAX,
    args: {
      orderBy: { id: 'asc' as const },
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    },
  };
}

export function pageOf<Row extends { id: string }, Item>(
  rows: Row[],
  limit: number,
  items: (page: Row[]) => Item[],
) {
  const page = rows.slice(0, limit);
  return {
    items: items(page),
    next_cursor: rows.length > limit ? page[page.length - 1].id : null,
    pagination: 'LIVE_KEYSET' as const,
  };
}

export async function offeringChoices(
  prisma: PrismaService,
  tenantId: string,
  org: string,
  query: MappingPageQueryDto,
) {
  const { limit, args } = pageArgs(query);
  const rows = await prisma.course_offerings.findMany({
    where: offeringsOfSchool(tenantId, org),
    select: OFFERING_LABEL,
    ...args,
    take: limit + 1,
  });
  return pageOf(rows, limit, (page) =>
    page.map((row) => ({ id: row.id, label: offeringLabel(row) })),
  );
}

export async function sectionChoices(
  prisma: PrismaService,
  tenantId: string,
  org: string,
  query: MappingPageQueryDto,
) {
  const { limit, args } = pageArgs(query);
  const rows = await prisma.class_sections.findMany({
    where: sectionsOfSchool(tenantId, org),
    select: { id: true, name: true },
    ...args,
    take: limit + 1,
  });
  return pageOf(rows, limit, (page) =>
    page.map((row) => ({ id: row.id, label: row.name })),
  );
}

export interface MappingRow {
  id: string;
  offering_id: string;
  class_section_id: string;
  created_at: Date;
  ended_at: Date | null;
  confirmed_at?: Date | null;
}

/** The names of at most one page of mappings; a retired side keeps its name. */
export async function mappingViews(
  prisma: PrismaService,
  tenantId: string,
  org: string,
  rows: MappingRow[],
) {
  const offerings = await prisma.course_offerings.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: org,
      id: { in: rows.map((row) => row.offering_id) },
    },
    select: OFFERING_LABEL,
    take: MAPPING_PAGE_MAX,
  });
  const sections = await prisma.class_sections.findMany({
    where: {
      tenant_id: tenantId,
      id: { in: rows.map((row) => row.class_section_id) },
    },
    select: { id: true, name: true },
    take: MAPPING_PAGE_MAX,
  });
  const offeringNames = new Map(
    offerings.map((row) => [row.id, offeringLabel(row)]),
  );
  const sectionNames = new Map(sections.map((row) => [row.id, row.name]));
  return rows.map((row) => ({
    id: row.id,
    offering_id: row.offering_id,
    offering_label: offeringNames.get(row.offering_id) ?? row.offering_id,
    class_section_id: row.class_section_id,
    class_section_name:
      sectionNames.get(row.class_section_id) ?? row.class_section_id,
    created_at: row.created_at,
    ended_at: row.ended_at,
    confirmed_at: row.confirmed_at ?? null,
  }));
}
