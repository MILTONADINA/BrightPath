import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { invalidCursorError } from '../common/keyset-pagination.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { ImpersonationLogFilters } from './impersonation-audit.service';

export interface RawImpersonationLog {
  id: string;
  impersonator_id: string;
  impersonator_name: string | null;
  target_user_id: string;
  target_user_name: string | null;
  tenant_id: string;
  reason: string | null;
  started_at: Date | null;
  ended_at: Date | null;
  actions_performed: bigint | number;
}

function targetScopeSql(scope?: ActorOrganizationScope) {
  if (scope?.tenantWide) return Prisma.empty;
  if (!scope || scope.organizationIds.length === 0)
    return Prisma.sql`AND FALSE`;
  return Prisma.sql`
    AND (target.organization_id IS NULL
         OR target.school_id IS NULL
         OR target.organization_id = target.school_id)
    AND COALESCE(target.organization_id, target.school_id)
        IN (${Prisma.join(scope.organizationIds)})
  `;
}

function activeValue(value?: string): boolean | null {
  return value === 'true' ? true : value === 'false' ? false : null;
}

function filtersSql(
  tenantId: string,
  filters: ImpersonationLogFilters | undefined,
) {
  const active = activeValue(filters?.isActive);
  return Prisma.sql`
    il.tenant_id = ${tenantId}::uuid
    AND (${filters?.impersonatorId ?? null}::uuid IS NULL
         OR il.admin_id = ${filters?.impersonatorId ?? null}::uuid)
    AND (${filters?.impersonatedId ?? null}::uuid IS NULL
         OR il.target_user_id = ${filters?.impersonatedId ?? null}::uuid)
    AND (${filters?.startDate ?? null}::timestamptz IS NULL
         OR il.started_at >= ${filters?.startDate ?? null}::timestamptz)
    AND (${filters?.endDate ?? null}::timestamptz IS NULL
         OR il.started_at <= ${filters?.endDate ?? null}::timestamptz)
    AND (${active}::boolean IS NULL OR (il.ended_at IS NULL) = ${active}::boolean)
  `;
}

/**
 * API-PAGE-AC-002: the cursor row, looked up inside the list's own target
 * scope. The inner `target` alias shadows the list's.
 */
function markerSql(
  tenantId: string,
  cursor: string | null,
  targetScope: Prisma.Sql,
) {
  return Prisma.sql`
    FROM impersonation_logs marker
    JOIN profiles target
      ON target.id = marker.target_user_id
     AND target.tenant_id = marker.tenant_id
    WHERE marker.id = ${cursor}::uuid
      AND marker.tenant_id = ${tenantId}::uuid
    ${targetScope}
  `;
}

export async function queryImpersonationLogPage(
  prisma: Pick<PrismaService, '$queryRaw'>,
  tenantId: string,
  filters: ImpersonationLogFilters | undefined,
  scope: ActorOrganizationScope | undefined,
  limit: number,
) {
  const predicates = filtersSql(tenantId, filters);
  const targetScope = targetScopeSql(scope);
  const cursor = filters?.cursor ?? null;
  const marker = markerSql(tenantId, cursor, targetScope);
  // An empty page would read as the end of the list, so refuse instead.
  if (cursor) {
    const found = await prisma.$queryRaw<Array<{ id: string }>>(
      Prisma.sql`SELECT marker.id ${marker}`,
    );
    if (found.length === 0) throw invalidCursorError();
  }
  const [rows, totals] = await Promise.all([
    prisma.$queryRaw<RawImpersonationLog[]>(Prisma.sql`
      SELECT il.id,
             il.admin_id AS impersonator_id,
             admin.full_name AS impersonator_name,
             il.target_user_id,
             target.full_name AS target_user_name,
             il.tenant_id, il.reason, il.started_at, il.ended_at,
             (SELECT COUNT(*) FROM audit_logs audit
                WHERE audit.tenant_id = il.tenant_id
                  AND audit.resource_type = 'impersonation'
                  AND audit.resource_id = il.id) AS actions_performed
      FROM impersonation_logs il
      LEFT JOIN profiles admin
        ON admin.id = il.admin_id AND admin.tenant_id = il.tenant_id
      JOIN profiles target
        ON target.id = il.target_user_id AND target.tenant_id = il.tenant_id
      WHERE ${predicates}
      ${targetScope}
      AND (${cursor}::uuid IS NULL OR (il.started_at, il.id) < (
        SELECT marker.started_at, marker.id ${marker}
      ))
      ORDER BY il.started_at DESC NULLS LAST, il.id DESC
      LIMIT ${limit + 1}
    `),
    prisma.$queryRaw<Array<{ total: bigint | number }>>(Prisma.sql`
      SELECT COUNT(*)::bigint AS total
      FROM impersonation_logs il
      JOIN profiles target
        ON target.id = il.target_user_id AND target.tenant_id = il.tenant_id
      WHERE ${predicates}
      ${targetScope}
    `),
  ]);
  const hasMore = rows.length > limit;
  const visible = hasMore ? rows.slice(0, limit) : rows;
  return {
    rows: visible,
    total: Number(totals[0]?.total ?? 0),
    hasMore,
    nextCursor: hasMore ? (visible.at(-1)?.id ?? null) : null,
  };
}

export async function queryImpersonationStats(
  prisma: Pick<PrismaService, '$queryRaw'>,
  tenantId: string,
  days: number,
  scope?: ActorOrganizationScope,
) {
  const targetScope = targetScopeSql(scope);
  return prisma.$queryRaw<
    Array<{
      total_sessions: bigint;
      active_sessions: bigint;
      unique_impersonators: bigint;
      unique_targets: bigint;
      avg_session_duration_minutes: number | null;
    }>
  >(Prisma.sql`
    SELECT COUNT(*) AS total_sessions,
           COUNT(*) FILTER (WHERE il.ended_at IS NULL) AS active_sessions,
           COUNT(DISTINCT il.admin_id) AS unique_impersonators,
           COUNT(DISTINCT il.target_user_id) AS unique_targets,
           AVG(EXTRACT(EPOCH FROM (il.ended_at - il.started_at)) / 60.0)
             FILTER (WHERE il.ended_at IS NOT NULL) AS avg_session_duration_minutes
    FROM impersonation_logs il
    JOIN profiles target
      ON target.id = il.target_user_id AND target.tenant_id = il.tenant_id
    WHERE il.tenant_id = ${tenantId}::uuid
      AND il.started_at >= NOW() - (${days} * INTERVAL '1 day')
    ${targetScope}
  `);
}
