import type { SchoolGrantActor } from '../../common/school-grant-actor.helper';
import type { Prisma } from '@prisma/client';
import type { AuditService } from '../../audit/audit.service';
import type { PrismaService } from '../../prisma/prisma.service';

/** The audit entry of one act, written in the act's own transaction. */
export function recordDecisionAct(
  audit: AuditService,
  tx: Prisma.TransactionClient,
  actor: SchoolGrantActor,
  action: 'CREATE' | 'UPDATE',
  resourceId: string,
  schoolId: string,
) {
  return audit.logAwait(
    {
      tenantId: actor.tenantId,
      userId: actor.userId,
      action,
      resourceType: 'finance.provider_operation_decision',
      resourceId,
      schoolId,
    },
    { tx },
  );
}

/** Names of the granted schools, for choosing a school from a list. */
export async function schoolNames(
  prisma: PrismaService,
  actor: SchoolGrantActor,
) {
  const items = await prisma.organizations.findMany({
    where: {
      tenant_id: actor.tenantId,
      id: { in: actor.scope.organizationIds },
    },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
    take: 100,
  });
  return { items };
}

export function scoped(actor: SchoolGrantActor) {
  return {
    tenant_id: actor.tenantId,
    organization_id: { in: actor.scope.organizationIds },
  };
}

export function page<T extends { id: string }>(rows: T[], limit: number) {
  const items = rows.slice(0, limit);
  return {
    items,
    next_cursor: rows.length > limit ? items[items.length - 1].id : null,
  };
}

/** The terms a draft carries and the published decision copies. */
export function decisionTerms(row: {
  operation: string;
  provider: string;
  product_version: string;
  account_ref: string;
  environment: string;
  country: string;
  currency?: string | null;
  evidence_digest: string;
  valid_from: Date | string;
  valid_to: Date | string;
}) {
  return {
    operation: row.operation,
    provider: row.provider,
    product_version: row.product_version,
    account_ref: row.account_ref,
    environment: row.environment,
    country: row.country,
    currency: row.currency ?? null,
    evidence_digest: row.evidence_digest,
    valid_from: new Date(row.valid_from),
    valid_to: new Date(row.valid_to),
  };
}
