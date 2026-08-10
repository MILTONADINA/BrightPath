import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { normalizeRole } from '../auth/app-roles';
import { PrismaService } from '../prisma/prisma.service';
import {
  CommChannelSpec,
  resolveCommPermissionChannel,
} from './comm-send-permission-channel.helper';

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
 * NOT enforced by this guard (documented scope cut — do not assume they work):
 * - `requires_approval` (needs an approval-queue detour on the send path)
 * - `daily_limit` (needs a per-sender daily counter)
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
}

interface CommSendRequest {
  user?: { sub?: string; userId?: string; tenant_id?: string };
  tenantId?: string;
  userRoles?: string[];
  authorizedRoles?: string[];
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
): { allowed: boolean; deniedRoles?: string[] } {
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
  const allowed = roles.some((r) => (byRole.get(r) ?? []).some(grants));
  return allowed ? { allowed: true } : { allowed: false, deniedRoles: roles };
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
        where: { user_id: userId, tenant_id: tenantId },
        select: { role: true },
        take: 100,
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
    const rows = await this.prisma.communication_role_permissions.findMany({
      where: {
        tenant_id: tenantId,
        channel: { equals: channel, mode: 'insensitive' },
      },
      select: { role: true, can_send: true, can_broadcast: true },
      take: 200,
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
    return true;
  }
}
