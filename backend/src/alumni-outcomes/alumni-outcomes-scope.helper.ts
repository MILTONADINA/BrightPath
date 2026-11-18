import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { requireAlumniScope } from '../alumni/alumni-organization-scope.helper';

/**
 * Every feature-49 read and write runs in one tenant AND one ADR-006 leaf
 * school. Prisma connects as service_role and bypasses RLS, so these two
 * predicates are the only isolation on the backend path (CLAUDE.md rule 8).
 */
export interface AlumniOutcomesContext {
  tenantId: string;
  organizationId: string;
  actorId: string;
}

export function resolveAlumniOutcomesContext(
  req: RoleScopedRequest,
  organizationId: string,
): AlumniOutcomesContext {
  const tenantId = requireTenantId(req.user?.tenant_id);
  const actorId = requireActorId(req.user?.sub ?? req.user?.userId);
  const scope = requireAlumniScope(req.organizationScope);
  assertScopeCoversOrganization(scope, organizationId);
  return { tenantId, organizationId, actorId };
}

/** The (tenant, leaf) predicate every feature-49 table query carries. */
export function leafWhere(ctx: AlumniOutcomesContext): {
  tenant_id: string;
  organization_id: string;
} {
  return { tenant_id: ctx.tenantId, organization_id: ctx.organizationId };
}

const logger = new Logger('AlumniOutcomes');

/**
 * Signals are counted by name and a bounded reason only: never names,
 * salaries, locations, cohort members or protected identifiers.
 */
export function recordAlumniOutcomesSignal(
  signal: string,
  reason?: string,
): void {
  logger.log(
    JSON.stringify({
      message: 'ALUMNI_OUTCOMES_SIGNAL',
      signal,
      ...(reason && { reason }),
    }),
  );
}

type AuditDb = Pick<Prisma.TransactionClient, 'audit_logs'>;

/**
 * Audit written in the SAME transaction as the effect it records. `changes`
 * carries reason codes, versions and digests only, never values.
 */
export async function auditAlumniOutcomes(
  db: AuditDb,
  ctx: AlumniOutcomesContext,
  action: string,
  resource: { type: string; id?: string | null },
  changes: Record<string, unknown> = {},
): Promise<void> {
  await db.audit_logs.create({
    data: {
      tenant_id: ctx.tenantId,
      school_id: ctx.organizationId,
      user_id: ctx.actorId,
      action,
      resource_type: resource.type,
      resource_id: resource.id ?? null,
      changes: changes as Prisma.InputJsonValue,
      status: 'success',
    },
  });
}

/** Keyset page bound shared by every feature-49 list (default 25, max 100). */
export function boundedLimit(limit: number | undefined): number {
  if (!Number.isFinite(limit) || !limit || limit < 1) return 25;
  return Math.min(Math.floor(limit), 100);
}
