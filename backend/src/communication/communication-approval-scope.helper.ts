import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  expandRoleImplications,
  normalizeRole,
  ROLE_ALIASES,
  type AppRole,
} from '../auth/app-roles';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type {
  ActorOrganizationScope,
  ActorRoleRow,
} from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { ApprovalDecision } from './dto/comm-approval.dto';

type ApprovalRow = Prisma.message_approvalsGetPayload<Record<string, never>>;
type ApprovalClient = Pick<PrismaService, '$queryRaw'>;

export interface ApprovalRouteAuthority {
  userId: string;
  organizationScope: ActorOrganizationScope;
  authorizedRoleRows: readonly ActorRoleRow[];
  authorizedRoles: readonly AppRole[];
}

/** Fail closed unless RolesGuard published the authority that admitted this route. */
export function approvalAuthorityFromRequest(
  request: RoleScopedRequest,
): ApprovalRouteAuthority {
  const userId = request.user?.sub ?? request.user?.userId;
  if (
    !userId ||
    !request.organizationScope ||
    !request.authorizedRoleRows?.length ||
    !request.authorizedRoles?.length
  ) {
    throw new ForbiddenException('Communication approval scope is required');
  }
  return {
    userId,
    organizationScope: request.organizationScope,
    authorizedRoleRows: request.authorizedRoleRows,
    authorizedRoles: request.authorizedRoles,
  };
}

function templateScopeSql(scope: ActorOrganizationScope) {
  if (scope.tenantWide) return Prisma.empty;
  if (scope.organizationIds.length === 0) return Prisma.sql`AND FALSE`;
  return Prisma.sql`AND template.organization_id IN (${Prisma.join(scope.organizationIds)})`;
}

function acceptedReviewerRoleNames(role: AppRole): string[] {
  return [
    role,
    ...Object.entries(ROLE_ALIASES)
      .filter(([, canonical]) => canonical === role)
      .map(([alias]) => alias),
  ];
}

/**
 * Keep role and school paired in every SQL branch. A principal@A plus owner@B
 * therefore cannot satisfy an owner-designated approval whose template is A.
 */
function routeAuthoritySql(authority: ApprovalRouteAuthority) {
  const routeRoles = new Set(
    authority.authorizedRoles
      .map((role) => normalizeRole(role))
      .filter((role): role is AppRole => role !== null),
  );
  const branches: Prisma.Sql[] = [];
  for (const row of authority.authorizedRoleRows) {
    const assignedRole = normalizeRole(row.role);
    if (!assignedRole) continue;
    const effectiveRoles = expandRoleImplications([assignedRole]).filter(
      (role) => routeRoles.has(role),
    );
    if (effectiveRoles.length === 0) continue;
    const reviewerNames = [
      ...new Set(effectiveRoles.flatMap(acceptedReviewerRoleNames)),
    ];
    const organization =
      row.organization_id == null
        ? Prisma.sql`TRUE`
        : Prisma.sql`template.organization_id = ${row.organization_id}::uuid`;
    branches.push(Prisma.sql`(
      ${organization}
      AND (
        approval.reviewer_role IS NULL
        OR LOWER(BTRIM(approval.reviewer_role)) IN (${Prisma.join(reviewerNames)})
      )
    )`);
  }
  return branches.length
    ? Prisma.sql`(${Prisma.join(branches, ' OR ')})`
    : Prisma.sql`FALSE`;
}

export async function createApprovalInScope(
  prisma: ApprovalClient,
  args: {
    tenantId: string;
    messageId: string;
    reviewerRole: string;
    expiresAt?: Date;
    authority: ApprovalRouteAuthority;
  },
): Promise<ApprovalRow | null> {
  const reviewerRole = normalizeRole(args.reviewerRole);
  if (!reviewerRole) {
    throw new BadRequestException('Reviewer role is not recognized');
  }
  const scopeSql = templateScopeSql(args.authority.organizationScope);
  const rows = await prisma.$queryRaw<ApprovalRow[]>(Prisma.sql`
    INSERT INTO public.message_approvals AS approval
      (tenant_id, message_id, requested_by, reviewer_role, status, expires_at)
    SELECT ${args.tenantId}::uuid,
           template.id,
           ${args.authority.userId}::uuid,
           ${reviewerRole},
           'pending',
           ${args.expiresAt ?? null}::timestamptz
      FROM public.communication_templates AS template
     WHERE template.id = ${args.messageId}::uuid
       AND template.tenant_id = ${args.tenantId}::uuid
       ${scopeSql}
       FOR SHARE OF template
    RETURNING approval.*
  `);
  return rows[0] ?? null;
}

/** INV-AUTHZ-018: every mutable eligibility field lives in this one CAS. */
export async function reviewApprovalInScope(
  prisma: ApprovalClient,
  args: {
    tenantId: string;
    approvalId: string;
    decision: ApprovalDecision;
    rejectionReason?: string;
    authority: ApprovalRouteAuthority;
  },
): Promise<ApprovalRow | null> {
  const scopeSql = templateScopeSql(args.authority.organizationScope);
  const authoritySql = routeAuthoritySql(args.authority);
  // `clock_timestamp()` is deliberate: CURRENT_TIMESTAMP freezes at the
  // transaction start and could stay pre-expiry while this UPDATE waits on a
  // competing row lock. The template SHARE lock similarly makes an
  // organization move serialize before or after this decision.
  const rows = await prisma.$queryRaw<ApprovalRow[]>(Prisma.sql`
    UPDATE public.message_approvals AS approval
       SET status = ${args.decision},
           reviewed_by = ${args.authority.userId}::uuid,
           reviewed_at = clock_timestamp(),
           rejection_reason = ${args.rejectionReason ?? null},
           updated_at = clock_timestamp()
     WHERE approval.id = ${args.approvalId}::uuid
       AND approval.tenant_id = ${args.tenantId}::uuid
       AND approval.status = 'pending'
       AND (approval.reviewer_id IS NULL
            OR approval.reviewer_id = ${args.authority.userId}::uuid)
       AND (approval.expires_at IS NULL
            OR approval.expires_at > clock_timestamp())
       AND EXISTS (
         SELECT 1
           FROM public.communication_templates AS template
          WHERE template.id = approval.message_id
            AND template.tenant_id = ${args.tenantId}::uuid
            AND template.tenant_id = approval.tenant_id
            ${scopeSql}
            AND ${authoritySql}
          FOR SHARE OF template
       )
    RETURNING approval.*
  `);
  return rows[0] ?? null;
}

/** Error shaping only; never authorizes the write above. */
export async function approvalExistsInScope(
  prisma: ApprovalClient,
  tenantId: string,
  approvalId: string,
  scope: ActorOrganizationScope,
): Promise<boolean> {
  const scopeSql = templateScopeSql(scope);
  const rows = await prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT approval.id
      FROM public.message_approvals AS approval
      JOIN public.communication_templates AS template
        ON template.id = approval.message_id
       AND template.tenant_id = approval.tenant_id
     WHERE approval.id = ${approvalId}::uuid
       AND approval.tenant_id = ${tenantId}::uuid
       AND template.tenant_id = ${tenantId}::uuid
       ${scopeSql}
     LIMIT 1
  `);
  return rows.length > 0;
}
