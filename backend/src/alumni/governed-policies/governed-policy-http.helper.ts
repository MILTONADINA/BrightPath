import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { isImpersonatedRequest } from '../../common/request-identity';
import { requireTenantId } from '../../common/require-tenant-id';
import type {
  AlumniPolicyPorts,
  PolicyActor,
  PolicyFamily,
} from './governed-policy.ports';
import type { Receipt } from './governed-policy-helper';
import { receiptValues } from './governed-policy-stored';
import type {
  PolicyReceiptDto,
  PolicyReceiptPageDto,
  PolicyWriteResultDto,
} from './governed-policy.dto';

export interface PolicyRequest {
  user?: {
    tenant_id?: string | null;
    sub?: string;
    userId?: string;
    actorSub?: string;
    impersonationSessionId?: string;
  };
}

/** Tenant and person come from the token, the school from the grant port. */
export async function policyActorFrom(
  req: PolicyRequest,
  ports: AlumniPolicyPorts,
  family: PolicyFamily,
): Promise<PolicyActor> {
  // `sub` is the impersonated person; their grants are never read.
  if (isImpersonatedRequest(req))
    throw new ForbiddenException({
      code: 'ALUMNI_POLICY_SCHOOL_NOT_GRANTED',
      message: 'This operation is not granted to the caller',
    });
  const userId = req.user?.sub ?? req.user?.userId;
  if (!userId) throw new UnauthorizedException();
  const tenantId = requireTenantId(req.user?.tenant_id);
  const organizationId = await ports.actingOrganizationId(
    tenantId,
    userId,
    family,
  );
  if (!organizationId)
    throw new ForbiddenException({
      code: 'ALUMNI_POLICY_SCHOOL_NOT_GRANTED',
      message: 'This operation is not granted to the caller',
    });
  return { tenantId, organizationId, userId };
}

export function receiptView(receipt: Receipt): PolicyReceiptDto {
  return {
    id: receipt.id,
    operation: receipt.operation,
    version: receipt.version_no,
    actorId: receipt.actor_id,
    subjectId: receipt.subject_id,
    targetId: receipt.target_id,
    values: receiptValues(receipt),
    reason: receipt.reason,
    evidenceRef: receipt.evidence_ref,
    provenance: receipt.provenance,
    createdAt: receipt.created_at.toISOString(),
  };
}

export const writeView = (result: {
  receipt: Receipt;
  replayed: boolean;
}): PolicyWriteResultDto => ({
  replayed: result.replayed,
  receipt: receiptView(result.receipt),
});

export const pageView = (page: {
  data: Receipt[];
  nextCursor: string | null;
}): PolicyReceiptPageDto => ({
  data: page.data.map(receiptView),
  nextCursor: page.nextCursor,
  pagination: 'LIVE_KEYSET',
});
