import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertUserInTenant, tenantOf } from './security-user-tenant.helper';

/**
 * SecurityWriteService — mutation side of the portal's security console:
 * gate-pass processing, tenant settings update, session lifecycle writes,
 * login-attempt logging, audit-event resolution and the re-auth sensitive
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
  ) {
    const tenantId = await tenantOf(this.prisma, callerId);
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const pass = await this.prisma.gate_passes.findFirst({
      where: { id: passId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!pass) throw new NotFoundException('Gate pass not found');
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

  /** Verify the target user belongs to the caller's tenant. */
  private async assertSameTenant(callerId: string, userId: string) {
    const tenantId = await tenantOf(this.prisma, callerId);
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const target = await this.prisma.profiles.findFirst({
      where: { id: userId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!target) throw new NotFoundException('User not found in tenant');
  }

  /** Terminate a specific set of a user's sessions (tenant-scoped). */
  async deleteSessions(callerId: string, userId: string, sessionIds: string[]) {
    await this.assertSameTenant(callerId, userId);
    return this.prisma.user_sessions.updateMany({
      where: { user_id: userId, id: { in: sessionIds }, is_active: true },
      data: { is_active: false, ended_at: new Date() },
    });
  }

  /** Terminate ALL of a user's sessions (sign-out-all / revoke-all). */
  async signOutAll(callerId: string, userId: string) {
    await this.assertSameTenant(callerId, userId);
    return this.prisma.user_sessions.updateMany({
      where: { user_id: userId, is_active: true },
      data: { is_active: false, ended_at: new Date() },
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

  /** Record a login attempt under the caller's tenant. */
  async logLoginAttempt(
    callerId: string,
    input: {
      email: string;
      success: boolean;
      user_id?: string;
      ip_address?: string;
      user_agent?: string;
      failure_reason?: string;
    },
  ) {
    const tenantId = await tenantOf(this.prisma, callerId);
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    if (input.user_id) {
      // Otherwise tenant A can forge failures for tenant B's UUID and the
      // user_id-only lockout counter will lock tenant B's victim.
      await assertUserInTenant(this.prisma, tenantId, input.user_id);
    }
    return this.prisma.login_attempts.create({
      data: {
        email: input.email,
        success: input.success,
        ip_address: input.ip_address ?? null,
        user_agent: input.user_agent ?? null,
        failure_reason: input.failure_reason ?? null,
        tenant_id: tenantId,
        ...(input.user_id ? { users: { connect: { id: input.user_id } } } : {}),
      },
    });
  }

  /** Clear login attempts for a user the caller administers. */
  async clearLoginAttempts(callerId: string, userId: string) {
    await this.assertSameTenant(callerId, userId);
    return this.prisma.login_attempts.deleteMany({
      where: { user_id: userId },
    });
  }

  /** Mark a security audit event resolved, scoped to the caller's tenant. */
  async resolveAuditEvent(callerId: string, eventId: string) {
    const tenantId = await tenantOf(this.prisma, callerId);
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const event = await this.prisma.security_audit_events.findFirst({
      where: { id: eventId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!event) throw new NotFoundException('Audit event not found');
    return this.prisma.security_audit_events.update({
      where: { id: eventId },
      data: { resolved: true, resolved_at: new Date(), resolved_by: callerId },
    });
  }

  /** Persist a sensitive-action audit entry into security_audit_events. */
  async logSensitiveAction(
    callerId: string,
    input: {
      action_type: 'view' | 'modify';
      entity_type: string;
      entity_id?: string | null;
      reauth_method?: string;
      reauth_completed?: boolean;
    },
  ) {
    const tenantId = await tenantOf(this.prisma, callerId);
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    return this.prisma.security_audit_events.create({
      data: {
        tenant_id: tenantId,
        user_id: callerId,
        event_type: `sensitive_action_${input.action_type}`,
        severity: 'low',
        description: `Sensitive ${input.action_type} on ${input.entity_type}`,
        metadata: {
          entity_type: input.entity_type,
          entity_id: input.entity_id ?? null,
          reauth_method: input.reauth_method ?? null,
          reauth_completed: input.reauth_completed ?? false,
        },
      },
    });
  }
}
