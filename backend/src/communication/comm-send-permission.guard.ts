import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { normalizeRole } from '../auth/app-roles';
import { PrismaService } from '../prisma/prisma.service';
import {
  CommChannelSpec,
  resolveCommPermissionChannel,
} from './comm-send-permission-channel.helper';
import { claimCommDailySlot } from './comm-send-governance.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/**
 * Enforcement point for the `communication_role_permissions` matrix
 * (per-tenant, per-role, per-channel `can_send` / `can_broadcast`).
 *
 * Before this guard the matrix was CRUD-only: the portal let a school
 * configure "teachers may not broadcast SMS" and NO send path consulted it.
 *
 * Wiring (route-level, on the real dispatch entry points):
 *
 *   @UseGuards(SupabaseGuard, RolesGuard, CommSendPermissionGuard)
 *   @CommSendPermission({ kind: 'broadcast', channel: 'in_app' })
 *   sendBroadcast(...) {}
 *
 *   // channel carried by the DTO:
 *   @CommSendPermission({ kind: 'send', bodyChannelField: 'channel' })
 *
 * Semantics — deliberately fail-CLOSED only where a matrix row exists:
 * - Tenant has NO row for (any of the caller's roles, channel) → ALLOW.
 *   An unconfigured tenant/role keeps working exactly as it did before this
 *   guard existed; rolling this out cannot break existing tenants.
 * - Every one of the caller's roles has a row on the channel and none of
 *   them grants the needed capability → 403.
 * - If ANY of the caller's roles is unconfigured on the channel → ALLOW
 *   (that role retains its legacy allowance; restricting multi-role users
 *   requires configuring each of their roles — least-over-block).
 * - Roles are canonicalized with normalizeRole() on BOTH sides, so a matrix
 *   row saved as 'school_admin' restricts a caller whose role is 'admin'.
 *
 * Ordering: place AFTER RolesGuard so `request.userRoles` / `request.tenantId`
 * are populated; the guard falls back to a tenant-scoped user_roles lookup if
 * they are not.
 *
 * Governance fields are enforced after capability resolution. Approval-required
 * roles cannot enter an immediate dispatch route, and daily limits use one
 * atomic Postgres counter shared by every guarded route/server instance.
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
  user?: { sub?: string; userId?: string; tenant_id?: string };
  tenantId?: string;
  userRoles?: string[];
  authorizedRoles?: string[];
  organizationScope?: ActorOrganizationScope;
  body?: Record<string, unknown>;
  params?: Record<string, unknown>;
}

const canonRole = (role: string): string =>
  normalizeRole(role) ?? role.trim().toLowerCase();

/**
 * Pure decision function (exported for tests). `rows` must already be
 * filtered to the (tenant, channel) under evaluation.
 */
export function evaluateCommSendPermission(
  rows: CommMatrixRow[],
  userRoles: string[],
  kind: CommSendKind,
): CommSendVerdict {
  const roles = [...new Set(userRoles.map(canonRole))];
  if (roles.length === 0) return { allowed: true };

  const byRole = new Map<string, CommMatrixRow[]>();
  for (const row of rows) {
    const key = canonRole(row.role);
    byRole.set(key, [...(byRole.get(key) ?? []), row]);
  }

  // Fail CLOSED only where configured: any caller role with no matrix row on
  // this channel keeps its legacy (pre-matrix) allowance.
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
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const spec = this.reflector.getAllAndOverride<
      CommSendPermissionSpec | undefined
    >(COMM_SEND_PERMISSION_KEY, [context.getHandler(), context.getClass()]);
    // No @CommSendPermission() metadata → this guard has nothing to enforce.
    if (!spec) return true;

    const request = context.switchToHttp().getRequest<CommSendRequest>();
    // Tenant strictly from the JWT (or RolesGuard's JWT-derived attachment) —
    // never from client-supplied headers/body. No tenant → the tenant-scoped
    // matrix cannot apply (platform-scope callers).
    const tenantId = request.user?.tenant_id ?? request.tenantId;
    if (!tenantId) return true;

    // Ownership/permission decisions use only roles that matched this route.
    // An unrelated secondary support role must not act as an unconfigured
    // escape hatch from a configured denial.
    let roles = request.authorizedRoles ?? request.userRoles;
    if (!roles) {
      const userId = request.user?.sub ?? request.user?.userId;
      if (!userId) return true; // authentication is SupabaseGuard's job
      const dbRoles = await this.prisma.user_roles.findMany({
        // INV-TRUTH-004: fallback authorization must use the caller's complete
        // tenant role set; a cap could hide a granting or configured role.
        where: { user_id: userId, tenant_id: tenantId },
        select: { role: true },
        // prisma-scan-allow-unbounded: every role held by this one tenant user
        // participates in the fail-open-per-unconfigured-role matrix semantics.
      });
      roles = dbRoles.map((r) => r.role);
    }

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
    const rows = await this.prisma.communication_role_permissions.findMany({
      // INV-TRUTH-004: the permission verdict must use the complete channel
      // matrix; a cap consumed by unrelated roles could hide a configured deny
      // and incorrectly turn it into the guard's unconfigured-role allowance.
      where: {
        tenant_id: tenantId,
        channel: { equals: channel, mode: 'insensitive' },
      },
      select: {
        role: true,
        can_send: true,
        can_broadcast: true,
        requires_approval: true,
        daily_limit: true,
      },
      // prisma-scan-allow-unbounded: tenant+channel matrix is a configuration
      // catalogue and every row is authoritative for the permission verdict.
    });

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
      const userId = request.user?.sub ?? request.user?.userId;
      if (!userId) {
        throw new ForbiddenException(
          'Unable to identify the sender for communication limit enforcement',
        );
      }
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
