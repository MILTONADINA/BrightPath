import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { ErrorCode } from '../../common/errors/error-codes';
import { pageWindow } from '../../common/dto/page-window.dto';
import type { RoleGrantActor } from './role-grant-rules.helper';
import { livePlatformRoleGrants } from './role-grant.resolver';
import { schoolGrantAuthority } from './role-grant-school-authority.helper';
import type { GrantPrincipalDto } from './dto/role-grant-list.dto';
import type {
  RoleGrantCandidatesQueryDto,
  RoleGrantCandidatesResponseDto,
} from './dto/role-grant-candidates.dto';

/** Feature 30 does not define recipient-directory eligibility. Until specified,
 * use only active, unarchived profiles in the verified caller's tenant.
 * Listing a candidate does not establish issue authority or bypass issue rules.
 */
export async function listRoleGrantCandidates(
  prisma: PrismaService,
  actor: RoleGrantActor,
  query: RoleGrantCandidatesQueryDto,
  now = new Date(),
): Promise<RoleGrantCandidatesResponseDto> {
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
      const authority = schoolGrantAuthority(
        actor,
        Prisma.sql`o.tenant_id`,
        Prisma.sql`o.id`,
        now,
      );
      const where = Prisma.sql`p.tenant_id = ${actor.tenantId}::uuid
      AND p.status = 'active' AND p.archived_at IS NULL
      AND EXISTS (SELECT 1 FROM public.organizations o
        WHERE o.tenant_id = ${actor.tenantId}::uuid AND o.id = ${query.schoolId}::uuid
          AND o.type = 'school' AND o.is_active = true AND o.archived_at IS NULL
          AND ${platform ? Prisma.sql`TRUE` : authority})
      ${query.q ? Prisma.sql`AND strpos(lower(coalesce(p.full_name, '')), lower(${query.q})) > 0` : Prisma.empty}`;
      const { skip, take } = pageWindow(query.page, query.limit ?? 25);
      const counts = await tx.$queryRaw<Array<{ total: bigint }>>(
        Prisma.sql`SELECT count(*) AS total FROM public.profiles p WHERE ${where}`,
      );
      const rows = await tx.$queryRaw<GrantPrincipalDto[]>(Prisma.sql`
      SELECT p.id, p.full_name AS display_name FROM public.profiles p
      WHERE ${where} ORDER BY p.full_name ASC NULLS LAST, p.id ASC LIMIT ${take} OFFSET ${skip}`);
      const total = Number(counts[0]?.total ?? 0);
      return {
        data: rows,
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
