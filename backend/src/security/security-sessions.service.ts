import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { terminateOtherSessions } from './security-session-termination.helper';

@Injectable()
export class SecuritySessionsService {
  constructor(private prisma: PrismaService) {}

  async executeFetchUserSessions(userId: string, callerTenantId: string) {
    // Verify both the target profile and every returned session belong to the
    // caller tenant. Shared identities can have sessions in several tenants.
    if (!callerTenantId) return [];
    const target = await this.prisma.profiles.findFirst({
      where: { id: userId, tenant_id: callerTenantId },
      select: { id: true },
    });
    if (!target) return [];
    // Explicit select EXCLUDING session_token. It holds Supabase's session_id
    // claim — an identifier, not a credential — but it is still the handle
    // revocation targets, so this admin/principal-facing listing does not
    // serialize other users' session handles.
    return this.prisma.user_sessions.findMany({
      where: { user_id: userId, tenant_id: callerTenantId, is_active: true },
      orderBy: { last_active_at: 'desc' },
      take: 100,
      select: {
        id: true,
        user_id: true,
        tenant_id: true,
        ip_address: true,
        user_agent: true,
        device_info: true,
        started_at: true,
        last_active_at: true,
        expires_at: true,
        ended_at: true,
        is_active: true,
      },
    });
  }

  async executeTerminateSession(sessionId: string, userId: string) {
    if (!userId) throw new ForbiddenException('User context required');
    const session = await this.prisma.user_sessions.findFirst({
      where: { id: sessionId, user_id: userId },
    });
    if (!session) {
      throw new NotFoundException(
        'Session not found or does not belong to user',
      );
    }
    return this.prisma.user_sessions.update({
      where: { id: sessionId },
      data: { is_active: false, ended_at: new Date() },
    });
  }

  /** Keep one session alive by ROW ID for intentional global self-service. See session-termination.helper. */
  executeTerminateAllOtherSessions(userId: string, currentSessionId: string) {
    return terminateOtherSessions(this.prisma, { userId, currentSessionId });
  }

  /** Administrative variant: the tenant argument is required and fail-closed. */
  executeTerminateAllOtherSessionsForTenant(
    userId: string,
    currentSessionId: string,
    tenantId: string,
  ) {
    return terminateOtherSessions(this.prisma, {
      userId,
      currentSessionId,
      tenantId,
    });
  }

  /** Keep one session alive by its Supabase session_id claim (session_token). */
  async executeTerminateAllOtherSessionsByToken(
    userId: string,
    currentSessionToken: string,
  ) {
    return this.prisma.user_sessions.updateMany({
      where: {
        user_id: userId,
        session_token: { not: currentSessionToken },
        is_active: true,
      },
      data: { is_active: false, ended_at: new Date() },
    });
  }

  async terminateAllSessions(userId: string) {
    return this.prisma.user_sessions.updateMany({
      where: { user_id: userId, is_active: true },
      data: { is_active: false, ended_at: new Date() },
    });
  }

  async fetchSecurityEvents(userId: string, tenantId: string, limit = 50) {
    // security_audit_events carries tenant_id; scope by the caller's tenant so a
    // privileged user cannot read another tenant's events for an arbitrary
    // userId (the sibling session route guards the same way). Empty tenant => no
    // rows (fail closed).
    if (!tenantId) return [];
    return this.prisma.security_audit_events.findMany({
      where: { user_id: userId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: limit,
    });
  }

  /**
   * Verify a target user_id resolves to a profile in the caller's tenant.
   * Used before logging a security event that attributes the event to a user
   * OTHER than the caller, so a privileged user cannot plant an audit row
   * attributing it to a foreign-tenant or nonexistent UUID (the DTO's "Must
   * belong to the caller" contract). Empty tenant => fail closed.
   */
  async assertUserInTenant(userId: string, tenantId: string): Promise<void> {
    if (!tenantId)
      throw new BadRequestException('user_id does not belong to the caller');
    const target = await this.prisma.profiles.findFirst({
      where: { id: userId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!target)
      throw new BadRequestException('user_id does not belong to the caller');
  }

  async logSecurityEvent(
    data: Prisma.security_audit_eventsUncheckedCreateInput,
  ) {
    return this.prisma.security_audit_events.create({ data });
  }

  async fetchAuditLogs(tenantId: string, limit = 5) {
    return this.prisma.security_audit_events.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: limit,
      select: {
        id: true,
        tenant_id: true,
        event_type: true,
        description: true,
        severity: true,
        created_at: true,
        user_id: true,
        ip_address: true,
        user_agent: true,
        metadata: true,
        resolved: true,
        resolved_at: true,
        resolved_by: true,
      },
    });
  }

  async fetchLoginAttempts(userId: string, limit = 20) {
    return this.prisma.login_attempts.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
      take: limit,
    });
  }

  async logLoginAttempt(data: Prisma.login_attemptsCreateInput) {
    return this.prisma.login_attempts.create({ data });
  }

  async fetchTrustedDevices(userId: string) {
    return this.prisma.trusted_devices.findMany({
      where: { user_id: userId },
      orderBy: { last_used_at: 'desc' },
      take: 100,
    });
  }

  async addTrustedDevice(data: Prisma.trusted_devicesCreateInput) {
    return this.prisma.trusted_devices.create({ data });
  }

  async removeTrustedDevice(deviceId: string, userId: string) {
    if (!userId) throw new ForbiddenException('User context required');
    const device = await this.prisma.trusted_devices.findFirst({
      where: { id: deviceId, user_id: userId },
    });
    if (!device) {
      throw new NotFoundException(
        'Device not found or does not belong to user',
      );
    }
    return this.prisma.trusted_devices.delete({ where: { id: deviceId } });
  }
}
