import {
  BadRequestException,
  ForbiddenException,
  HttpException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { readSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { lockApproverSchool } from '../approver-grants/approver-grants-clock.helper';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import type { SchoolCapabilityRequest } from '../auth/role-grants/school-capability.guard';
import {
  grantSchools,
  schoolCapabilityGrants,
} from '../auth/role-grants/school-capability-grants.helper';
import {
  decodeListCursorId,
  encodeListCursor,
} from '../common/bound-list-cursor.helper';

function requireFactor(required: boolean, proven: boolean) {
  if (!required || proven) return;
  throw Object.assign(
    new DomainException(
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
      'A second factor is required for this action',
    ),
    { provenNoEffect: true },
  );
}

/**
 * A refusal raised before the first write, or inside the transaction that it
 * rolls back, wrote nothing: the same intent may run again once the cause is
 * gone.
 */
export async function refusedWhole<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof HttpException)
      Object.assign(error, { provenNoEffect: true });
    throw error;
  }
}

export function actor(req: SchoolCapabilityRequest) {
  const snapshot = readSnapshot(req);
  // The acting school narrows: a grant at any other school is not used.
  const grants = (req.schoolCapabilityGrants ?? []).filter(
    (g) => g.organizationId === snapshot?.leafSchoolId,
  );
  const schools = grantSchools(grants);
  if (schools.length !== 1)
    throw Object.assign(new ForbiddenException('One school required'), {
      provenNoEffect: true,
    });
  const duties = new Set(grants.map((g) => g.role));
  const principal = requestGrantPrincipalId(req).toLowerCase();
  const tenant_id = requestTenantId(req);
  const proven =
    snapshot?.assurance === 'aal2' &&
    !snapshot.revoked &&
    snapshot.subjectId === principal &&
    snapshot.tenantId === tenant_id;
  requireFactor(
    grants.some((g) => g.requiresFactor),
    proven,
  );
  return {
    scope: { tenant_id, organization_id: schools[0] },
    principal,
    sessionId:
      (req.user as { sessionId?: string | null } | undefined)?.sessionId ??
      null,
    preparer: duties.size === 1 && duties.has('finance_preparer'),
    approver: duties.size === 1 && duties.has('finance_approver'),
  };
}
export type PurchaseActor = ReturnType<typeof actor>;

export function checkIntent(key: string, intent: string) {
  if (key !== intent)
    throw Object.assign(
      new BadRequestException('Matching Idempotency-Key required'),
      { provenNoEffect: true },
    );
}

// Resolve the named duty again under the same lock as school grant changes.
export async function authorize(
  tx: Prisma.TransactionClient,
  { scope, principal, sessionId }: PurchaseActor,
  family: 'purchase' | 'supplier' | 'purchase_currency',
  approval: boolean,
) {
  const { tenant_id: tenantId, organization_id: school } = scope;
  await lockApproverSchool(tx, tenantId, school);
  const grants = await schoolCapabilityGrants(tx, {
    tenantId,
    principalId: principal,
    capabilities: [`finance.${family}.prepare`, `finance.${family}.approve`],
  });
  const expected = `finance.${family}.${approval ? 'approve' : 'prepare'}`;
  const here = grants.filter((g) => g.organizationId === school);
  if (!here.length || here.some((g) => g.capability !== expected))
    throw new ForbiddenException('School purchasing duty required');
  // Read again after the lock: a proof that lapsed while waiting refuses.
  if (here.some((g) => g.requiresFactor))
    requireFactor(
      true,
      (await loadSessionElevation(tx, principal, sessionId)) !== null,
    );
}

export function keyset(
  { scope }: PurchaseActor,
  endpoint: string,
  cursor: string | undefined,
  limit: number,
) {
  const binding = {
    endpoint,
    keyKind: 'id' as const,
    filter: {},
    tenantId: scope.tenant_id,
    schoolIds: [scope.organization_id],
  };
  const after = decodeListCursorId(cursor, binding);
  return {
    where: { ...scope, ...(after && { id: { gt: after } }) },
    next: (rows: { id: string }[]) =>
      rows.length > limit
        ? encodeListCursor(rows[limit - 1].id, binding)
        : null,
  };
}
