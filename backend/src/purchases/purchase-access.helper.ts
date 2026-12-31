import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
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

export function actor(req: SchoolCapabilityRequest) {
  const grants = req.schoolCapabilityGrants ?? [];
  const schools = grantSchools(grants);
  if (schools.length !== 1) throw new ForbiddenException('One school required');
  const duties = new Set(grants.map((g) => g.role));
  return {
    scope: { tenant_id: requestTenantId(req), organization_id: schools[0] },
    principal: requestGrantPrincipalId(req).toLowerCase(),
    preparer: duties.size === 1 && duties.has('finance_preparer'),
    approver: duties.size === 1 && duties.has('finance_approver'),
  };
}
export type PurchaseActor = ReturnType<typeof actor>;

export function checkIntent(key: string, intent: string) {
  if (key !== intent)
    throw new BadRequestException('Matching Idempotency-Key required');
}

// Resolve the named duty again under the same lock as school grant changes.
export async function authorize(
  tx: Prisma.TransactionClient,
  { scope, principal }: PurchaseActor,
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
  if (
    !grants.length ||
    grants.some((g) => g.organizationId !== school || g.capability !== expected)
  )
    throw new ForbiddenException('School purchasing duty required');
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
