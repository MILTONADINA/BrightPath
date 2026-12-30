import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import {
  canonicalCommunicationRole,
  CommChannelSpec,
  communicationMatrixRowsForChannel,
  resolveCommPermissionChannel,
} from './comm-send-permission-channel.helper';
import { claimCommDailySlot } from './comm-send-governance.helper';
import { assertSendStaysAtSchool } from './communication-school-reach.helper';
import type {
  ActorOrganizationScope,
  ActorRoleRow,
} from '../common/organization-scope.helper';
import { communicationAssignedPolicyRolesFromRequest } from './communication-permission-projection.helper';
import {
  COMM_CAPABILITY_GRANTS,
  COMM_CAPABILITY_NOT_GRANTED,
  requireCommCapability,
  type CommCapabilityGrantSource,
} from './outbox/comm-capability-grants';
import { isImpersonatedRequest } from '../common/request-identity';
import type { CommunicationCapability } from '../common/capabilities/communication.capabilities';

/**
 * features/feature-09 FR-024 (BP-COMMS-CAPABILITY-001). Send gate for the legacy
 * dispatch routes (broadcasts, announcements, SMS, email, extended messages, HOD
 * announcements).
 *
 *   @UseGuards(SupabaseGuard, RolesGuard, CommSendPermissionGuard)
 *   @CommSendPermission({ kind: 'broadcast', channel: 'in_app' })
 *
 * Authority is an explicit capability, never a role label and never the legacy
 * `communication_role_permissions` matrix:
 * - kind 'send' requires `communication.message.send`, kind 'broadcast' requires
 *   `communication.broadcast.send`, asked of the COMM_CAPABILITY_GRANTS source for
 *   the caller's tenant and (when it names exactly one) school. No grant source is
 *   decided (OWNER-GRANT-001), so the bound DenyAll source refuses every request
 *   with COMM_CAPABILITY_NOT_GRANTED. A caller with no tenant is refused too.
 * - After a grant, the matrix may only NARROW the send: a configured deny refuses,
 *   requires_approval stops an immediate dispatch, and daily_limit is claimed
 *   atomically. An unconfigured role row is not an allowance; it simply does not
 *   narrow a send the capability already authorized.
 *
 * Ordering: place AFTER RolesGuard so `authorizedRoleRows`, organization scope and
 * tenant context are populated. Missing or inconsistent role attachments fail closed.
 */
export type CommSendKind = 'send' | 'broadcast';

export interface CommSendPermissionSpec extends CommChannelSpec {
  kind: CommSendKind;
  /** Static channel for the route. Defaults to 'email'. */
  channel?: string;
  /**
   * Read the channel from this request-body field when present (e.g. a
   * compose DTO with `channel: 'sms' | 'email' | 'whatsapp'`). The value the
   * matrix is checked against is then the same value the dispatch path uses,
   * so the restriction row for that channel applies consistently.
   */
  bodyChannelField?: string;
  /** Resolve the channel from communications.type using this route param. */
  communicationIdParam?: string;
}

export const COMM_SEND_PERMISSION_KEY = 'comm_send_permission';

/** FR-024: the capability each guarded dispatch kind requires. */
export const COMM_SEND_KIND_CAPABILITY: Record<
  CommSendKind,
  CommunicationCapability
> = {
  send: 'communication.message.send',
  broadcast: 'communication.broadcast.send',
};

/**
 * The school a capability is asked for: the one school the caller's authorizing
 * rows name, else null (a tenant-wide request a grant source must grant tenant-wide).
 */
export function commGrantOrganizationId(
  scope: ActorOrganizationScope | undefined,
): string | null {
  if (!scope || scope.tenantWide) return null;
  return scope.organizationIds.length === 1 ? scope.organizationIds[0] : null;
}

export const CommSendPermission = (spec: CommSendPermissionSpec) =>
  SetMetadata(COMM_SEND_PERMISSION_KEY, spec);

export interface CommMatrixRow {
  role: string;
  can_send: boolean;
  can_broadcast: boolean;
  requires_approval?: boolean;
  daily_limit?: number | null;
}

export interface CommSendVerdict {
  allowed: boolean;
  deniedRoles?: string[];
  requiresApproval?: boolean;
  dailyLimit?: number | null;
}

interface CommSendRequest {
  user?: {
    sub?: string;
    userId?: string;
    tenant_id?: string;
    actorSub?: string;
    impersonationSessionId?: string;
  };
  tenantId?: string;
  authorizedRoles?: string[];
  authorizedRoleRows?: ActorRoleRow[];
  namedGrantAdmitted?: boolean;
  organizationScope?: ActorOrganizationScope;
  body?: Record<string, unknown>;
  params?: Record<string, unknown>;
}

/**
 * Pure NARROWING function (exported for tests). `rows` must already be filtered
 * to the (tenant, channel) under evaluation. It runs only after the FR-024
 * capability granted the send: `allowed: true` means "the matrix does not narrow
 * this send", never "the matrix authorizes it".
 */
export function evaluateCommSendPermission(
  rows: CommMatrixRow[],
  userRoles: string[],
  kind: CommSendKind,
): CommSendVerdict {
  const roles = [...new Set(userRoles.map(canonicalCommunicationRole))];
  if (roles.length === 0) return { allowed: true };

  const byRole = new Map<string, CommMatrixRow[]>();
  for (const row of rows) {
    const key = canonicalCommunicationRole(row.role);
    byRole.set(key, [...(byRole.get(key) ?? []), row]);
  }

  // Narrow only where configured: a caller role with no matrix row on this
  // channel adds no restriction to the capability-granted send.
  if (roles.some((r) => !byRole.has(r))) return { allowed: true };

  const grants = (row: CommMatrixRow) =>
    kind === 'broadcast' ? row.can_broadcast : row.can_send;
  const grantingRows = roles.flatMap((r) =>
    (byRole.get(r) ?? []).filter(grants),
  );
  if (grantingRows.length === 0) {
    return { allowed: false, deniedRoles: roles };
  }

  // Role privileges combine as a union: if any role that grants this action
  // does not require approval, that role is a legitimate immediate-send path.
  // Likewise, an uncapped granting role remains uncapped; otherwise the most
  // permissive configured cap wins. This mirrors the existing "any grant"
  // capability semantics and avoids making a secondary restrictive role
  // silently remove privileges granted by another authorized role.
  const requiresApproval = grantingRows.every(
    (row) => row.requires_approval === true,
  );
  const dailyLimit = grantingRows.some((row) => row.daily_limit == null)
    ? null
    : Math.max(...grantingRows.map((row) => row.daily_limit ?? 0));
  return { allowed: true, requiresApproval, dailyLimit };
}

@Injectable()
export class CommSendPermissionGuard implements CanActivate {
  private readonly logger = new Logger(CommSendPermissionGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const spec = this.reflector.getAllAndOverride<
      CommSendPermissionSpec | undefined
    >(COMM_SEND_PERMISSION_KEY, [context.getHandler(), context.getClass()]);
    // No @CommSendPermission() metadata → this guard has nothing to enforce.
    if (!spec) return true;

    const request = context.switchToHttp().getRequest<CommSendRequest>();
    // Tenant strictly from the JWT (or RolesGuard's JWT-derived attachment) —
    // never from client-supplied headers/body. FR-024: a send with no tenant has
    // no grant to hold, so it is refused rather than waved through.
    const tenantId = request.user?.tenant_id ?? request.tenantId;
    const actorId = request.user?.sub ?? request.user?.userId;
    // Feature 30 FR-073: the grant read sees only the subject, so an
    // impersonated request is refused before it (feature 05 FR-016).
    if (!tenantId || !actorId || isImpersonatedRequest(request)) {
      throw new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED);
    }
    // FR-024: the explicit capability is the authority; it is asked before any
    // matrix read, so the legacy matrix can never admit a send on its own.
    await requireCommCapability(this.grants, {
      tenantId,
      organizationId: commGrantOrganizationId(request.organizationScope),
      actorId,
      capability: COMM_SEND_KIND_CAPABILITY[spec.kind],
    });
    // Feature 30 FR-073: a send granted at a school reaches only that school.
    // A request that names none is the grant source's to decide (the stored
    // named grants refuse it).
    const school = commGrantOrganizationId(request.organizationScope);
    if (spec.kind === 'send' && school) {
      await assertSendStaysAtSchool(this.prisma, tenantId, school, actorId, {
        body: request.body,
        draftId: spec.communicationIdParam
          ? request.params?.[spec.communicationIdParam]
          : undefined,
      });
    }

    // INV-AUTHZ-027: per-role policy uses the assigned identities carried by
    // the route-authorizing rows. `authorizedRoles` may contain an implied role
    // used only by RolesGuard (class_teacher -> teacher), so treating it as the
    // policy identity would disagree with other assigned-role enforcement.
    // A sender the named grant admitted with no label has no matrix identity.
    const roles =
      request.namedGrantAdmitted && !request.authorizedRoles?.length
        ? []
        : communicationAssignedPolicyRolesFromRequest(request);

    const channel = await resolveCommPermissionChannel(
      this.prisma,
      spec,
      request,
      tenantId,
    );
    // The target service owns the tenant-scoped 404; do not turn a missing
    // draft into a misleading permission denial on the default channel.
    if (!channel) return true;
    if (
      spec.communicationIdParam &&
      (channel === 'sms' || channel === 'whatsapp')
    ) {
      // INV-AUTHZ-020: the guard cannot know the durable recipient count and
      // therefore cannot classify send versus broadcast or reserve exact cost.
      // The compose service repeats this policy inside the owned-DRAFT lock and
      // supplies the one-use authority required at the provider boundary.
      return true;
    }
    const tenantRows =
      await this.prisma.communication_role_permissions.findMany({
        // INV-TRUTH-004 / INV-AUTHZ-027: the permission verdict must use the
        // complete tenant matrix, then apply the same canonical channel identity
        // as writes and projections. SQL case-insensitive equality does not match
        // legacy whitespace and could turn a configured deny into an allowance.
        where: { tenant_id: tenantId },
        select: {
          role: true,
          channel: true,
          can_send: true,
          can_broadcast: true,
          requires_approval: true,
          daily_limit: true,
        },
        // prisma-scan-allow-unbounded: every tenant matrix row must be considered
        // because legacy channel spelling is canonicalized after the read.
      });
    const rows = communicationMatrixRowsForChannel(tenantRows, channel);

    // The matrix narrows a granted send only; an unconfigured role is no allowance
    // because the capability above already decided authority.
    const verdict = evaluateCommSendPermission(rows, roles, spec.kind);
    if (!verdict.allowed) {
      this.logger.warn(
        `Comm-matrix denial: tenant=${tenantId} roles=${(
          verdict.deniedRoles ?? []
        ).join(',')} channel=${channel} kind=${spec.kind}`,
      );
      throw new ForbiddenException(
        `Your role is not permitted to ${
          spec.kind === 'broadcast' ? 'broadcast' : 'send messages'
        } on the ${channel} channel`,
      );
    }

    if (verdict.requiresApproval) {
      this.logger.warn(
        `Communication approval required: channel=${channel} kind=${spec.kind}`,
      );
      // The existing approval queue gates communication templates. Immediate
      // raw-body endpoints cannot truthfully mark themselves approved, so they
      // must stop here; an approval authority dispatches the reviewed template.
      throw new ForbiddenException(
        'This communication requires approval before it can be dispatched',
      );
    }

    if (verdict.dailyLimit != null) {
      const userId = actorId;
      let claimed = false;
      try {
        claimed = await claimCommDailySlot(this.prisma, {
          tenantId,
          userId,
          channel,
          limit: verdict.dailyLimit,
        });
      } catch {
        // Cost/governance limits fail CLOSED. A counter outage must not turn a
        // configured paid-channel cap into unlimited dispatch.
        this.logger.error(
          `Communication daily-limit reservation failed: channel=${channel}`,
        );
        throw new ServiceUnavailableException(
          'Unable to verify the communication daily limit',
        );
      }
      if (!claimed) {
        throw new HttpException(
          `Your daily ${channel} communication limit (${verdict.dailyLimit}) has been reached`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }
    return true;
  }
}

/**
 * features/feature-09 FR-024. A change to content that was already sent (edit,
 * publish/unpublish, audience change, retraction) is a send step: it needs the
 * same explicit capability as the original send, never only a role label.
 * Unlike CommSendPermissionGuard this asks the capability alone: an edit or a
 * retraction is not a new dispatch, so it reads no role matrix and claims no
 * daily send slot. Deny by default (DenyAllCommCapabilityGrants).
 */
export const COMM_ROUTE_CAPABILITY_KEY = 'comm-route-capability';

export const RequireCommCapability = (capability: CommunicationCapability) =>
  SetMetadata(COMM_ROUTE_CAPABILITY_KEY, capability);

@Injectable()
export class CommCapabilityRouteGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
    private readonly prisma?: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const capability = this.reflector.getAllAndOverride<
      CommunicationCapability | undefined
    >(COMM_ROUTE_CAPABILITY_KEY, [context.getHandler(), context.getClass()]);
    // A route that applies this guard without naming a capability is a wiring
    // defect: refuse rather than wave it through.
    if (!capability) throw new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED);
    const request = context.switchToHttp().getRequest<CommSendRequest>();
    // Tenant and actor come from the verified session only, never the body.
    const tenantId = request.user?.tenant_id ?? request.tenantId;
    const actorId = request.user?.sub ?? request.user?.userId;
    if (!tenantId || !actorId || isImpersonatedRequest(request)) {
      throw new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED);
    }
    await requireCommCapability(this.grants, {
      tenantId,
      organizationId: commGrantOrganizationId(request.organizationScope),
      actorId,
      capability,
    });
    // Feature 30 FR-073: editing a sent message is a send step to its
    // recipients. Without the store the reach cannot be shown: refused.
    const messageId = request.params?.id;
    const school = commGrantOrganizationId(request.organizationScope);
    if (capability === COMM_SEND_KIND_CAPABILITY.send && messageId && school) {
      if (!this.prisma)
        throw new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED);
      await assertSendStaysAtSchool(this.prisma, tenantId, school, actorId, {
        messageId,
      });
    }
    return true;
  }
}
