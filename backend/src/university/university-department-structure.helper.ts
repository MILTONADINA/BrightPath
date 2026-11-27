import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  AcademicStructureRule,
  AcademicStructureRuleSource,
} from './university-tertiary-ports';
import { structureRefusal } from './university-structure-versions.helper';
import type { TertiaryLeafScope } from './university-tertiary-scope.helper';

/**
 * features/feature-62 FR-017: a department/trade version follows the
 * institution's academic-structure rule. A flat model may omit a faculty; a
 * parented model accepts only its exact same-leaf, current published faculty
 * version. A parent department is accepted only where the rule allows nesting,
 * only from the same leaf, only as its current published version and never
 * when it would form a cycle. Every refusal happens before commit.
 */

export interface DepartmentStructureRequest {
  departmentStableId: string;
  facultyVersionId: string | null;
  parentDepartmentVersionId: string | null;
}

export async function requireStructureRule(
  source: AcademicStructureRuleSource,
  scope: TertiaryLeafScope,
): Promise<AcademicStructureRule> {
  let rule: AcademicStructureRule | null = null;
  try {
    rule = await source.currentRule(scope.tenantId, scope.organizationId);
  } catch {
    rule = null;
  }
  if (!rule)
    throw new DomainException(
      ErrorCode.TERTIARY_STRUCTURE_RULE_MISSING,
      'This institution has no academic-structure rule version; department versions stay disabled',
    );
  return rule;
}

async function currentPublishedFacultyVersion(
  tx: Prisma.TransactionClient,
  scope: TertiaryLeafScope,
  stableId: string,
) {
  return tx.faculty_versions.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      stable_id: stableId,
      publication_state: 'published',
    },
    orderBy: { version_no: 'desc' },
    select: { id: true },
  });
}

async function currentPublishedDepartmentVersion(
  tx: Prisma.TransactionClient,
  scope: TertiaryLeafScope,
  stableId: string,
) {
  return tx.department_versions.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      stable_id: stableId,
      publication_state: 'published',
    },
    orderBy: { version_no: 'desc' },
    select: { id: true },
  });
}

/** Validate the requested parents against the rule; throws 422 on refusal. */
export async function assertDepartmentStructure(
  tx: Prisma.TransactionClient,
  scope: TertiaryLeafScope,
  rule: AcademicStructureRule,
  request: DepartmentStructureRequest,
): Promise<void> {
  if (rule.model === 'parented' && !request.facultyVersionId)
    throw structureRefusal(
      'This institution uses a parented structure; name the exact faculty version',
      'faculty_required',
    );
  if (request.facultyVersionId) {
    const faculty = await tx.faculty_versions.findFirst({
      where: {
        id: request.facultyVersionId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
      select: { id: true, stable_id: true },
    });
    if (!faculty)
      throw structureRefusal(
        'The faculty version is not in this school',
        'cross_school_parent',
      );
    const current = await currentPublishedFacultyVersion(
      tx,
      scope,
      faculty.stable_id,
    );
    if (current?.id !== faculty.id)
      throw structureRefusal(
        'The faculty version is not the current published version',
        'stale_parent',
      );
  }
  if (!request.parentDepartmentVersionId) return;
  if (!rule.allowDepartmentNesting)
    throw structureRefusal(
      'This institution does not allow departments inside departments',
      'nesting_not_allowed',
    );
  const parent = await tx.department_versions.findFirst({
    where: {
      id: request.parentDepartmentVersionId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    },
    select: { id: true, stable_id: true },
  });
  if (!parent)
    throw structureRefusal(
      'The parent department version is not in this school',
      'cross_school_parent',
    );
  if (parent.stable_id === request.departmentStableId)
    throw structureRefusal('A department cannot be its own parent', 'cycle');
  const current = await currentPublishedDepartmentVersion(
    tx,
    scope,
    parent.stable_id,
  );
  if (current?.id !== parent.id)
    throw structureRefusal(
      'The parent department version is not the current published version',
      'stale_parent',
    );
}
