/**
 * Feature 94 workflow duties of a platform operator: the school is a stored row
 * the operator picked (its tenant is read from it, never sent), and the duty is
 * read again inside the writing transaction.
 */
import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { loadSessionAssurance } from '../auth/mfa-session-proof.helper';
import { operatorRefusal } from '../auth/role-grants/authority-source.operator.helper';
import type {
  OperatorRosterMarkStore,
  OperatorRosterSource,
} from '../auth/role-grants/authority-source.ports';
import type { WorkflowContractCapability } from '../common/capabilities/workflow-contract.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { beforeAnyWrite } from '../common/errors/no-effect.helper';
import { requireActorId } from '../common/require-actor-id';

export interface WorkflowOperator {
  readonly actorId: string;
  readonly sessionId: string | null;
}

export function workflowOperator(req: {
  user?: { sub?: string | null };
}): WorkflowOperator {
  const user = req.user as { sub?: string; sessionId?: string } | undefined;
  return {
    actorId: requireActorId(user?.sub),
    sessionId: user?.sessionId ?? null,
  };
}

export interface WorkflowSchool {
  readonly tenantId: string;
  readonly organizationId: string;
}

export async function operatorSchool(
  prisma: Pick<Prisma.TransactionClient, 'schools'>,
  organizationId: string,
): Promise<WorkflowSchool> {
  const school = await prisma.schools.findFirst({
    where: { organization_id: organizationId },
    select: { tenant_id: true },
  });
  if (!school?.tenant_id) {
    throw beforeAnyWrite(
      new ForbiddenException('That school is not available'),
    );
  }
  return { tenantId: school.tenant_id, organizationId };
}

export async function requireStillOperator(
  tx: Prisma.TransactionClient,
  ports: { roster: OperatorRosterSource; marks: OperatorRosterMarkStore },
  by: WorkflowOperator,
  capability: WorkflowContractCapability,
): Promise<void> {
  const refusal = await operatorRefusal(ports, {
    personId: by.actorId,
    capability,
    now: new Date(),
    tx,
    records: false,
  });
  if (refusal !== null) {
    throw beforeAnyWrite(
      new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'This operation is not permitted',
      ),
    );
  }
  const proof = await loadSessionAssurance(tx, by.actorId, by.sessionId);
  if (!proof.elevation || !proof.hasVerifiedFactor) {
    throw beforeAnyWrite(
      new DomainException(
        ErrorCode.SECURITY_STEP_UP_REQUIRED,
        'A second factor is required for this action',
      ),
    );
  }
}
