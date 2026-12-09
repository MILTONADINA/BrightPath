import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { terminateOtherSessions } from './security-session-termination.helper';
import { recordNativeSessionEnds } from '../auth/native-custody-session-end.helper';
import { revokeAllUserSessions } from '../auth/session-tracking.helper';
import {
  fetchActiveSessionPage,
  SessionPageQuery,
} from './security-session-page.helper';
import { fetchSecurityAuditLogPage } from './security-audit-log-page.helper';
import { SecurityAuditLogPageQueryDto } from './dto/security-audit-log-query.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

@Injectable()
export class SecuritySessionsService {
  constructor(private prisma: PrismaService) {}

  executeFetchUserSessions(
    userId: string,
    callerTenantId: string,
    query: SessionPageQuery = {},
  ) {
    return fetchActiveSessionPage(this.prisma, userId, callerTenantId, query);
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
    const endedAt = new Date();
    // ADR-012 F18: the end and its custody row commit or roll back together.
    await this.prisma.$transaction(async (tx) => {
      await tx.user_sessions.updateMany({
        where: { user_id: userId, session_token: session.session_token },
        data: { is_active: false, ended_at: endedAt },
      });
      await recordNativeSessionEnds(tx, {
        userId,
        endedAt,
        actor: 'SESSION_OWNER',
      });
    });
    return this.prisma.user_sessions.findFirst({
      where: { id: sessionId, user_id: userId },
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
  executeTerminateAllOtherSessionsByToken(
    userId: string,
    currentSessionToken: string,
  ) {
    const endedAt = new Date();
    // ADR-012 F18: the end and its custody row commit or roll back together.
    return this.prisma.$transaction(async (tx) => {
      const ended = await tx.user_sessions.updateMany({
        where: {
          user_id: userId,
          session_token: { not: currentSessionToken },
          is_active: true,
        },
        data: { is_active: false, ended_at: endedAt },
      });
      await recordNativeSessionEnds(tx, {
        userId,
        endedAt,
        actor: 'SESSION_OWNER',
      });
      return ended;
    });
  }

  async terminateAllSessions(userId: string) {
    return revokeAllUserSessions(this.prisma, userId, {
      custodyActor: 'SESSION_OWNER',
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

  fetchAuditLogs(
    tenantId: string,
    query: SecurityAuditLogPageQueryDto = {},
    scope?: ActorOrganizationScope,
  ) {
    return fetchSecurityAuditLogPage(this.prisma, tenantId, query, scope);
  }

  // INV-TENANCY-001: login_attempts has no organization scope, so the caller's
  // tenant is the whole predicate. A bare user_id read returned another
  // tenant's login/IP history for a privileged caller naming any target UUID.
  async fetchLoginAttempts(userId: string, tenantId: string, limit = 20) {
    if (!tenantId) throw new BadRequestException('Tenant context required');
    return this.prisma.login_attempts.findMany({
      where: { user_id: userId, tenant_id: tenantId },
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
