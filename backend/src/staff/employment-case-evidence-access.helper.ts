import type { Tx } from './employment-appeal.helper';
import { evaluateCaseRole } from './employment-case-role.guard';
import { EMPLOYMENT_CASE_ROLES } from './employment-case-role.rules';
import {
  caseScopeForRoleHolder,
  investigationForSubject,
} from './employment-case-workspace.helper';

/**
 * Evidence access for EmploymentCaseWorkspaceService.evidence: a current case-role
 * holder, else the derived subject employee (subject-only projection), else null.
 */
export async function evidenceAccess(
  tx: Tx,
  tenantId: string,
  caseId: string,
  actorUserId: string,
): Promise<{
  organizationId: string;
  investigationId: string | null;
  subjectOnly: boolean;
} | null> {
  const scope = await caseScopeForRoleHolder(tx, tenantId, caseId, actorUserId);
  if (scope) {
    const role = await evaluateCaseRole(
      tx,
      scope,
      caseId,
      actorUserId,
      EMPLOYMENT_CASE_ROLES,
    );
    if (role.status === 'current') {
      const investigation = await tx.employment_investigations.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: scope.organizationId,
          complaint_id: caseId,
        },
        select: { id: true },
      });
      return {
        organizationId: scope.organizationId,
        investigationId: investigation?.id ?? null,
        subjectOnly: false,
      };
    }
  }
  const subject = await investigationForSubject(
    tx,
    tenantId,
    caseId,
    actorUserId,
  );
  if (!subject) return null;
  return {
    organizationId: subject.organization_id,
    investigationId: subject.id,
    subjectOnly: true,
  };
}
