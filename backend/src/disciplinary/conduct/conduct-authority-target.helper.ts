import { HttpException, NotFoundException } from '@nestjs/common';
import { assertLeafSchool } from '../../auth/role-grants/role-grant-rules.helper';
import type { PrincipalActor } from '../../auth/principal-capabilities.guard';
import type { NamedApproverService } from '../../approver-grants/named-approver.service';
import {
  authorityDenied,
  versionConflict,
  type ConductAuthorityTx,
} from './conduct-authority-ceremony.helper';

/** A step on a stored record answers an unresolvable school as a missing record. */
export async function assertTargetSchool(
  tx: ConductAuthorityTx,
  actor: PrincipalActor,
  organizationId: string,
): Promise<void> {
  try {
    await assertLeafSchool(tx, actor.tenantId, organizationId);
  } catch (error) {
    if (error instanceof HttpException && error.getStatus() === 404)
      throw new NotFoundException('Not found');
    throw error;
  }
}

const ASSIGNMENT_FAMILIES = [
  {
    prefix: 'safety',
    approver: 'conduct.safety_appointments',
    capability: 'conduct_safety_authority',
  },
  {
    prefix: 'retention',
    approver: 'conduct.retention_appointments',
    capability: 'conduct_retention_operator',
  },
] as const;

/** Feature 60 FR-022: a transition learns its family only from the stored row,
 * so the actor is decided for both families before that row is read. A person
 * named for neither reads nothing; a person named for one gets, for a row of
 * the other family, the same refusal as for no row. The ceremony check still
 * runs on the row's family afterwards.
 */
export async function loadAssignmentForDecider(
  approver: Pick<NamedApproverService, 'decision' | 'requireNamedApprover'>,
  tx: ConductAuthorityTx,
  actor: PrincipalActor,
  organizationId: string,
  id: string,
) {
  if (actor.impersonated) authorityDenied();
  await assertTargetSchool(tx, actor, organizationId);
  const notHeld = [];
  for (const family of ASSIGNMENT_FAMILIES) {
    const decision = await approver.decision(
      organizationId,
      family.approver,
      actor.principalId,
      tx,
    );
    if (decision !== 'NAMED_APPROVER') notHeld.push({ family, decision });
  }
  const refuse = (family: (typeof ASSIGNMENT_FAMILIES)[number]) =>
    approver.requireNamedApprover(
      organizationId,
      family.approver,
      actor.principalId,
      tx,
    );
  // "Not named yet" only when neither family has anyone who could approve.
  if (notHeld.length === ASSIGNMENT_FAMILIES.length)
    await refuse(
      (notHeld.find((n) => n.decision === 'APPROVER_NOT_NAMED') ?? notHeld[0])
        .family,
    );
  const row = await tx.conduct_safety_assignments.findFirst({
    where: { id, tenant_id: actor.tenantId, organization_id: organizationId },
  });
  const family = ASSIGNMENT_FAMILIES.find(
    (f) => f.capability === row?.capability,
  );
  const other = notHeld[0]?.family;
  if (other && (!family || family === other)) await refuse(other);
  if (!row) throw new NotFoundException('Assignment not found');
  if (!family) versionConflict();
  return { row, prefix: family.prefix };
}
