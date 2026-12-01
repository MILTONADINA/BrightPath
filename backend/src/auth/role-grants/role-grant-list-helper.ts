import { Prisma } from '@prisma/client';
import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  decodeCompoundListCursor,
  encodeCompoundListCursor,
  type ListCursorBinding,
} from '../../common/bound-list-cursor.helper';
import type { RoleGrantActor } from './role-grant-rules.helper';
import { livePlatformRoleGrants } from './role-grant.resolver';
import { SCHOOL_ROLES } from './first-school-role.catalogue';
import { schoolGrantAuthority } from './role-grant-school-authority.helper';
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
  const take = Math.min(Math.max(query.limit ?? 25, 1), 100);
  const binding: ListCursorBinding & { keyKind: 'timestamp-id' } = {
    endpoint: 'GET /access/role-grants',
    keyKind: 'timestamp-id',
    tenantId: actor.tenantId,
    schoolIds: query.schoolId ? [query.schoolId] : null,
    filter: {
      principalId: query.principalId,
      status: query.status ?? 'active',
      actorId: actor.principalId,
      order: 'created_at:desc,id:desc',
    },
  };
  const cursor = decodeCompoundListCursor(query.cursor, binding);
  return prisma.$transaction(
    async (tx) => {
      const platform =
        (
          await livePlatformRoleGrants(tx, {
            principalId: actor.principalId,
            now,
          })
        ).length > 0;
      const schoolAuthority = schoolGrantAuthority(
        actor,
        Prisma.sql`g.tenant_id`,
        Prisma.sql`g.organization_id`,
        now,
      );
      const active = Prisma.sql`r.id IS NULL AND g.status = 'ACTIVE' AND g.effective_from <= ${now}
    AND (g.effective_to IS NULL OR g.effective_to > ${now})`;
      const status = query.status ?? 'active';
      const where = Prisma.sql`g.tenant_id = ${actor.tenantId}::uuid AND g.scope_kind = 'SCHOOL'
    AND g.role IN (${Prisma.join([...SCHOOL_ROLES])})
    AND EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = g.organization_id
      AND o.tenant_id = g.tenant_id AND o.type = 'school' AND o.is_active = true AND o.archived_at IS NULL)
    AND ${platform ? Prisma.sql`TRUE` : schoolAuthority}
    ${query.principalId ? Prisma.sql`AND g.principal_id = ${query.principalId}::uuid` : Prisma.empty}
    ${query.schoolId ? Prisma.sql`AND g.organization_id = ${query.schoolId}::uuid` : Prisma.empty}
    ${cursor ? Prisma.sql`AND (g.created_at, g.id) < (${cursor.sort}::timestamptz, ${cursor.id}::uuid)` : Prisma.empty}
    ${status === 'active' ? Prisma.sql`AND (${active})` : status === 'revoked' ? Prisma.sql`AND r.id IS NOT NULL` : Prisma.empty}`;
      const from = Prisma.sql`FROM public.access_grants g
    LEFT JOIN public.access_grant_revocations r ON r.grant_id = g.id
      AND r.tenant_id = g.tenant_id AND r.organization_id = g.organization_id`;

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
            /** Exact microsecond sort text; keyset cursor only, never returned. */
            sort_key: string;
          }
        >
      >(Prisma.sql`SELECT g.id, g.principal_id, p.full_name AS principal_display_name,
      g.role, g.organization_id AS school_id, g.operations, g.effective_from, g.effective_to,
      json_build_object('id', g.granted_by, 'display_name', b.full_name) AS granted_by,
      g.created_at AS granted_at,
      to_char(g.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS sort_key,
      r.revoked_at, r.reason AS revocation_reason,
      CASE WHEN r.id IS NOT NULL THEN 'REVOKED' WHEN ${active} THEN 'ACTIVE' ELSE 'INACTIVE' END AS state
      ${from}
      LEFT JOIN public.profiles p ON p.id = g.principal_id AND p.tenant_id = g.tenant_id
      LEFT JOIN public.profiles b ON b.id = g.granted_by
        AND (b.tenant_id = g.tenant_id OR b.tenant_id IS NULL)
      WHERE ${where} ORDER BY g.created_at DESC, g.id DESC LIMIT ${take + 1}`);
      const page = rows.slice(0, take);
      const hasMore = rows.length > take;
      const last = page.at(-1);
      return {
        data: page.map(({ sort_key: _sortKey, ...row }) => ({
          ...row,
          effective_from: row.effective_from.toISOString(),
          effective_to: row.effective_to?.toISOString() ?? null,
          granted_at: row.granted_at.toISOString(),
          revoked_at: row.revoked_at?.toISOString() ?? null,
        })),
        meta: {
          pagination: 'LIVE_KEYSET',
          nextCursor:
            hasMore && last
              ? encodeCompoundListCursor(
                  { sort: last.sort_key, id: last.id },
                  binding,
                )
              : null,
          limit: take,
          hasMore,
        },
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
}
