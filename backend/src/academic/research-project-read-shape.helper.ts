import type { Prisma } from '@prisma/client';

export const RESEARCH_PROJECT_RELATIONS = {
  staff_research_projects_supervisor_idTostaff: {
    select: { id: true, profiles: { select: { full_name: true } } },
  },
  staff_research_projects_co_supervisor_idTostaff: {
    select: { id: true, profiles: { select: { full_name: true } } },
  },
  student_program_enrollments: {
    select: {
      id: true,
      // Ownership proof for the embedded row (INV-TENANCY-004); stripped from
      // the response by shapeResearchProject.
      tenant_id: true,
      registration_number: true,
      students: { select: { profiles: { select: { full_name: true } } } },
      programs: { select: { program_name: true } },
    },
  },
} as const;

/**
 * Read predicate: the project's own tenant, plus its enrollment's tenant. A
 * project whose FK points at another tenant's enrollment (FK drift, or a
 * service_role write) is not returned at all (INV-TENANCY-004).
 */
export function researchProjectReadWhere(
  tenantId: string,
  scopeWhere: Prisma.research_projectsWhereInput,
): Prisma.research_projectsWhereInput {
  return {
    tenant_id: tenantId,
    AND: [
      scopeWhere,
      { student_program_enrollments: { is: { tenant_id: tenantId } } },
    ],
  };
}

/**
 * Returns the embedded enrollment only when its tenant_id is the caller's
 * tenant; otherwise null. Fails closed when ownership cannot be established.
 */
function ownedEnrollment(value: unknown, tenantId: string) {
  if (!value || typeof value !== 'object') return null;
  const fields: Record<string, unknown> = { ...value };
  const owner = fields.tenant_id;
  delete fields.tenant_id;
  return owner === tenantId ? fields : null;
}

export function shapeResearchProject(
  row: Record<string, unknown>,
  tenantId: string,
) {
  const {
    staff_research_projects_supervisor_idTostaff: supervisor,
    staff_research_projects_co_supervisor_idTostaff: co_supervisor,
    student_program_enrollments: enrollment,
    ...rest
  } = row;
  return {
    ...rest,
    student_program_enrollments: ownedEnrollment(enrollment, tenantId),
    supervisor,
    co_supervisor,
  };
}
