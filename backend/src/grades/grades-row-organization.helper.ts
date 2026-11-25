import { Prisma } from '@prisma/client';
import { organizationFromSection } from './grades-write-organization.guard';

/**
 * FR-016 (INV-TENANCY-001, ADR-006, INV-AUTHZ-022): the school leaf a grade row
 * belongs to.
 *
 * grades.class_section_id is a public.class_sections id; the school leaf is the
 * section's parent class (`classes.organization_id`), or the section's program
 * when the section has no parent class. That is the same relation
 * grades-write-organization.guard already uses to authorize a persisted grade.
 * An unresolvable section yields null: NULL is never read as a wildcard.
 */
export type GradeSectionReader = Pick<
  Prisma.TransactionClient,
  'class_sections'
>;

const SECTION_ORGANIZATION_SELECT = {
  classes: { select: { organization_id: true } },
  programs: { select: { organization_id: true } },
} as const;

export async function resolveGradeRowOrganization(
  db: GradeSectionReader,
  tenantId: string,
  classSectionId: string,
): Promise<string | null> {
  const section = await db.class_sections.findFirst({
    where: { id: classSectionId, tenant_id: tenantId },
    select: SECTION_ORGANIZATION_SELECT,
  });
  return organizationFromSection(section);
}

/** One lookup per distinct class section in a bulk batch. */
export async function resolveBulkGradeRowOrganizations(
  db: GradeSectionReader,
  tenantId: string,
  classSectionIds: readonly string[],
): Promise<Map<string, string | null>> {
  const unique = [...new Set(classSectionIds)];
  const entries = await Promise.all(
    unique.map(
      async (id) =>
        [id, await resolveGradeRowOrganization(db, tenantId, id)] as const,
    ),
  );
  return new Map(entries);
}
