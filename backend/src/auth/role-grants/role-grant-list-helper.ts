import { Prisma } from '@prisma/client';
import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import { ErrorCode } from '../../common/errors/error-codes';
import { pageWindow } from '../../common/dto/page-window.dto';
import type { RoleGrantActor } from './role-grant-rules.helper';
import { livePlatformRoleGrants } from './role-grant.resolver';
import { SCHOOL_ROLES } from './first-school-role.catalogue';
import type {
  RoleGrantListItemDto,
  RoleGrantListQueryDto,
  RoleGrantListResponseDto,
} from './dto/role-grant-list.dto';

/** Correlated scope: never materialize/truncate a caller's school inventory.
 * Both target and authority grants carry tenant + exact school predicates.
 * PLATFORM authority uses the existing closed control-plane resolver.
 */
export async function listRoleGrants(
  prisma: PrismaService,
  actor: RoleGrantActor,
  query: RoleGrantListQueryDto,
  now = new Date(),
): Promise<RoleGrantListResponseDto> {
  if (actor.impersonated)
    throw new ForbiddenException({ code: ErrorCode.ACCESS_AUTHORITY_DENIED });
  return prisma.$transaction(
    async (tx) => {
      const platform =
        (
          await livePlatformRoleGrants(tx, {
            principalId: actor.principalId,
            now,
          })
        ).length > 0;
      const schoolAuthority = Prisma.sql`EXISTS (
    SELECT 1 FROM public.access_grants a
    WHERE a.tenant_id = ${actor.tenantId}::uuid AND a.tenant_id = g.tenant_id
      AND a.organization_id = g.organization_id AND a.scope_kind = 'SCHOOL'
      AND a.principal_id = ${actor.principalId}::uuid AND a.role = 'school_administrator'
      AND a.status = 'ACTIVE' AND a.effective_from <= ${now}
      AND (a.effective_to IS NULL OR a.effective_to > ${now})
      AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations ar
        WHERE ar.tenant_id = a.tenant_id AND ar.organization_id = a.organization_id AND ar.grant_id = a.id)
  )`;
      const active = Prisma.sql`r.id IS NULL AND g.status = 'ACTIVE' AND g.effective_from <= ${now}
    AND (g.effective_to IS NULL OR g.effective_to > ${now})`;
      const status = query.status ?? 'active';
      const where = Prisma.sql`g.tenant_id = ${actor.tenantId}::uuid AND g.scope_kind = 'SCHOOL'
    AND g.role IN (${Prisma.join([...SCHOOL_ROLES])})
    AND EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = g.organization_id
      AND o.tenant_id = g.tenant_id AND o.type = 'school' AND o.is_active = true AND o.archived_at IS NULL)
    AND ${platform ? Prisma.sql`TRUE` : schoolAuthority}
    ${query.principalId ? Prisma.sql`AND g.principal_id = ${query.principalId}::uuid` : Prisma.empty}
    ${status === 'active' ? Prisma.sql`AND (${active})` : status === 'revoked' ? Prisma.sql`AND r.id IS NOT NULL` : Prisma.empty}`;
      const from = Prisma.sql`FROM public.access_grants g
    LEFT JOIN public.access_grant_revocations r ON r.grant_id = g.id
      AND r.tenant_id = g.tenant_id AND r.organization_id = g.organization_id`;
      const { skip, take } = pageWindow(query.page, query.limit ?? 25);
      // Count and page share one snapshot, including current authorization/revocation facts.
      const counts = await tx.$queryRaw<Array<{ total: bigint }>>(
        Prisma.sql`SELECT count(*) AS total ${from} WHERE ${where}`,
      );
      // Grantor identity is only the exact provenance id of an already scoped
      // grant. Tenantless profiles are the closed PLATFORM operator class.
      const rows = await tx.$queryRaw<
        Array<
          Omit<
            RoleGrantListItemDto,
            'effective_from' | 'effective_to' | 'granted_at' | 'revoked_at'
          > & {
            effective_from: Date;
            effective_to: Date | null;
            granted_at: Date;
            revoked_at: Date | null;
          }
        >
      >(Prisma.sql`SELECT g.id, g.principal_id, p.full_name AS principal_display_name,
      g.role, g.organization_id AS school_id, g.operations, g.effective_from, g.effective_to,
      json_build_object('id', g.granted_by, 'display_name', b.full_name) AS granted_by,
      g.created_at AS granted_at, r.revoked_at, r.reason AS revocation_reason,
      CASE WHEN r.id IS NOT NULL THEN 'REVOKED' WHEN ${active} THEN 'ACTIVE' ELSE 'INACTIVE' END AS state
      ${from}
      LEFT JOIN public.profiles p ON p.id = g.principal_id AND p.tenant_id = g.tenant_id
      LEFT JOIN public.profiles b ON b.id = g.granted_by
        AND (b.tenant_id = g.tenant_id OR b.tenant_id IS NULL)
      WHERE ${where} ORDER BY g.created_at DESC, g.id DESC LIMIT ${take} OFFSET ${skip}`);
      const total = Number(counts[0]?.total ?? 0);
      return {
        data: rows.map((row) => ({
          ...row,
          effective_from: row.effective_from.toISOString(),
          effective_to: row.effective_to?.toISOString() ?? null,
          granted_at: row.granted_at.toISOString(),
          revoked_at: row.revoked_at?.toISOString() ?? null,
        })),
        meta: {
          total,
          page: query.page ?? 1,
          limit: take,
          hasMore: skip + rows.length < total,
        },
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
}
