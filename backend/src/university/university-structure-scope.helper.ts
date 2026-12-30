import type { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  requireTertiaryLeaf,
  tertiaryOrganizationWhere,
  tertiaryResourceNotFound,
  type TertiaryLeafScope,
  type TertiaryOperation,
} from './university-tertiary-scope.helper';

/**
 * FR-015 + FR-016/017: resolve the stable faculty or department a version
 * belongs to through the tenant + operational-leaf + resource predicates, then
 * bind the exact leaf scope every following statement uses. A faculty or
 * department of another school, or of a group root, answers 404.
 */

export async function scopedFacultyLeaf(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  facultyId: string,
  operation: TertiaryOperation,
): Promise<TertiaryLeafScope> {
  const faculty = await prisma.faculties.findFirst({
    where: {
      id: facultyId,
      tenant_id: context.tenantId,
      ...(await tertiaryOrganizationWhere(prisma, context, operation)),
    },
    select: { id: true, organization_id: true },
  });
  if (!faculty)
    throw tertiaryResourceNotFound(operation, facultyId, 'Faculty not found');
  return requireTertiaryLeaf(
    prisma,
    context,
    faculty.organization_id,
    operation,
  );
}

export async function scopedDepartmentLeaf(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  departmentId: string,
  operation: TertiaryOperation,
): Promise<TertiaryLeafScope> {
  const department = await prisma.academic_departments.findFirst({
    where: {
      id: departmentId,
      tenant_id: context.tenantId,
      faculties: {
        tenant_id: context.tenantId,
        ...(await tertiaryOrganizationWhere(prisma, context, operation)),
      },
    },
    select: { id: true, faculties: { select: { organization_id: true } } },
  });
  if (!department)
    throw tertiaryResourceNotFound(
      operation,
      departmentId,
      'Department not found',
    );
  return requireTertiaryLeaf(
    prisma,
    context,
    department.faculties.organization_id,
    operation,
  );
}

type VersionRow = {
  id: string;
  organization_id: string;
  stable_id: string;
  version_no: number;
  supersedes_id: string | null;
  description: string | null;
  publication_state: string;
  published_at: Date | null;
  created_at: Date;
};

function baseView(row: VersionRow) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    stable_id: row.stable_id,
    version_no: row.version_no,
    supersedes_id: row.supersedes_id,
    description: row.description,
    publication_state: row.publication_state,
    published_at: row.published_at ? row.published_at.toISOString() : null,
    created_at: row.created_at.toISOString(),
    authority_effect: 'none' as const,
  };
}

export function facultyVersionView(
  row: VersionRow & { faculty_name: string; faculty_code: string },
) {
  return {
    ...baseView(row),
    faculty_name: row.faculty_name,
    faculty_code: row.faculty_code,
  };
}

export function departmentVersionView(
  row: VersionRow & {
    department_name: string;
    department_code: string;
    structure_model: string;
    structure_rule_ref: string;
    faculty_version_id: string | null;
    parent_department_version_id: string | null;
  },
) {
  return {
    ...baseView(row),
    department_name: row.department_name,
    department_code: row.department_code,
    structure_model: row.structure_model,
    structure_rule_ref: row.structure_rule_ref,
    faculty_version_id: row.faculty_version_id,
    parent_department_version_id: row.parent_department_version_id,
  };
}

/** Decode the version keyset cursor (already pattern-validated by the DTO). */
export function versionCursor(cursor?: string): number | null {
  if (!cursor) return null;
  const value = Number(cursor);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}
