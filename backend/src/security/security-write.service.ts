import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  tenantForTargetUser as tenantForTarget,
  tenantOf,
} from './security-user-tenant.helper';
import { revokeAllUserSessions } from '../auth/session-tracking.helper';
import { recordNativeSessionEnds } from '../auth/native-custody-session-end.helper';
import {
  SensitiveActionInput,
  writeSensitiveActionAudit,
} from './security-sensitive-action-audit.helper';
import { resolveSecurityAuditEvent } from './security-audit-resolution.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertGatePassInScope } from './security-gate-pass-scope.helper';

/**
 * SecurityWriteService — mutation side of the portal's security console:
 * gate-pass processing, tenant settings update, session lifecycle writes,
 * login-attempt clearing, audit-event resolution and the re-auth sensitive
 * action log. tenant_id is ALWAYS resolved from the authenticated caller's
 * profile, never from the request body/params.
 */
@Injectable()
export class SecurityWriteService {
  constructor(private prisma: PrismaService) {}

  /** Approve/reject a gate pass scoped to the caller's tenant. */
  async processGatePass(
    callerId: string,
    passId: string,
    status: 'approved' | 'rejected',
    securityNotes?: string,
    scope?: ActorOrganizationScope,
  ) {
    const tenantId = await tenantOf(this.prisma, callerId);
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    await assertGatePassInScope(this.prisma, tenantId, passId, scope);
    // TOCTOU: atomic compare-and-set on status='pending' — a concurrent
    // approve/reject makes count===0 -> 409 (no double-decision overwrite).
    const claimed = await this.prisma.gate_passes.updateMany({
      where: { id: passId, tenant_id: tenantId, status: 'pending' },
      data: {
        status,
        approved_by: callerId,
        approved_at: new Date(),
        ...(securityNotes ? { security_notes: securityNotes } : {}),
        updated_at: new Date(),
      },
    });
    if (claimed.count === 0)
      throw new ConflictException('Gate pass is no longer pending');
    return this.prisma.gate_passes.findFirst({
      where: { id: passId, tenant_id: tenantId },
    });
  }

  /** Upsert tenant security settings for the caller's tenant. */
  async updateSettings(
    callerId: string,
    patch: Record<string, unknown>,
  ): Promise<{ success: boolean }> {
    const tenantId = await tenantOf(this.prisma, callerId);
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const data = { ...patch, updated_at: new Date() };
    await this.prisma.tenant_security_settings.upsert({
      where: { tenant_id: tenantId },
      update: data,
      create: { tenant_id: tenantId, ...data },
    });
    return { success: true };
  }

  /**
   * Terminate a specific set of a user's sessions (tenant-scoped). ADR-012 F18:
   * each native-bound session ended here writes one TENANT_ADMINISTRATOR
   * custody row in the same transaction as the update.
   */
  async deleteSessions(
    callerId: string,
    userId: string,
    sessionIds: string[],
    scope?: ActorOrganizationScope,
  ) {
    const tenantId = await tenantForTarget(
      this.prisma,
      callerId,
      userId,
      scope,
    );
    const endedAt = new Date();
    return this.prisma.$transaction(async (tx) => {
      const ended = await tx.user_sessions.updateMany({
        where: {
          user_id: userId,
          tenant_id: tenantId,
          id: { in: sessionIds },
          is_active: true,
        },
        data: { is_active: false, ended_at: endedAt },
      });
      await recordNativeSessionEnds(tx, {
        userId,
        tenantId,
        sessionIds,
        endedAt,
        actor: 'TENANT_ADMINISTRATOR',
      });
      return ended;
    });
  }

  /** Terminate ALL of a user's sessions (sign-out-all / revoke-all). */
  async signOutAll(
    callerId: string,
    userId: string,
    scope?: ActorOrganizationScope,
  ) {
    const tenantId = await tenantForTarget(
      this.prisma,
      callerId,
      userId,
      scope,
    );
    return revokeAllUserSessions(this.prisma, userId, {
      tenantId,
      custodyActor: 'TENANT_ADMINISTRATOR',
    });
  }

  /** Bump last_active_at on a session the caller owns. */
  async touchSession(callerId: string, sessionId: string) {
    if (!callerId) throw new ForbiddenException('User context required');
    const session = await this.prisma.user_sessions.findFirst({
      where: { id: sessionId, user_id: callerId },
      select: { id: true },
    });
    if (!session) throw new NotFoundException('Session not found');
    return this.prisma.user_sessions.update({
      where: { id: sessionId },
      data: { last_active_at: new Date() },
    });
  }

  /** Clear login attempts for a user the caller administers. */
  async clearLoginAttempts(
    callerId: string,
    userId: string,
    scope?: ActorOrganizationScope,
  ) {
    const tenantId = await tenantForTarget(
      this.prisma,
      callerId,
      userId,
      scope,
    );
    return this.prisma.login_attempts.deleteMany({
      where: { user_id: userId, tenant_id: tenantId },
    });
  }

  /** Resolve an audit event inside the caller's tenant AND school scope. */
  async resolveAuditEvent(
    callerId: string,
    eventId: string,
    scope?: ActorOrganizationScope,
  ) {
    const tenantId = await tenantOf(this.prisma, callerId);
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    return resolveSecurityAuditEvent(
      this.prisma,
      tenantId,
      callerId,
      eventId,
      scope,
    );
  }

  /** Persist a sensitive-action audit entry into security_audit_events. */
  async logSensitiveAction(
    callerId: string,
    sessionId: string | null | undefined,
    input: SensitiveActionInput,
  ) {
    const tenantId = await tenantOf(this.prisma, callerId);
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    return writeSensitiveActionAudit(
      this.prisma,
      { tenantId, userId: callerId, sessionId },
      input,
    );
  }
}
