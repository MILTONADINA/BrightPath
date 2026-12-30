import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SecurityAuditLogPageQueryDto } from './dto/security-audit-log-query.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { SecuritySessionsService } from './security-sessions.service';
import { SecurityMfaService } from './security-mfa.service';
import { SecurityLockoutService } from './security-lockout.service';

@Injectable()
export class SecurityService {
  readonly logger = new Logger(SecurityService.name);

  constructor(
    private sessions: SecuritySessionsService,
    private mfa: SecurityMfaService,
    private lockout: SecurityLockoutService,
  ) {}

  // ===== Sessions =====
  executeFetchUserSessions(
    userId: string,
    callerTenantId: string,
    query: { cursor?: string; limit?: number } = {},
  ) {
    return this.sessions.executeFetchUserSessions(
      userId,
      callerTenantId,
      query,
    );
  }
  executeTerminateSession(sessionId: string, userId: string) {
    return this.sessions.executeTerminateSession(sessionId, userId);
  }
  /** Keep one session alive by its Supabase session_id CLAIM (session_token). */
  executeTerminateAllOtherSessionsByToken(userId: string, token: string) {
    return this.sessions.executeTerminateAllOtherSessionsByToken(userId, token);
  }

  executeTerminateAllOtherSessions(userId: string, currentSessionId: string) {
    return this.sessions.executeTerminateAllOtherSessions(
      userId,
      currentSessionId,
    );
  }
  executeTerminateAllOtherSessionsForTenant(
    userId: string,
    currentSessionId: string,
    tenantId: string,
  ) {
    return this.sessions.executeTerminateAllOtherSessionsForTenant(
      userId,
      currentSessionId,
      tenantId,
    );
  }
  terminateAllSessions(userId: string) {
    return this.sessions.terminateAllSessions(userId);
  }

  // ===== Security Events =====
  fetchSecurityEvents(userId: string, tenantId: string, limit = 50) {
    return this.sessions.fetchSecurityEvents(userId, tenantId, limit);
  }
  assertUserInTenant(userId: string, tenantId: string): Promise<void> {
    return this.sessions.assertUserInTenant(userId, tenantId);
  }
  async logSecurityEvent(
    data: Prisma.security_audit_eventsUncheckedCreateInput,
  ) {
    const result = await this.sessions.logSecurityEvent(data);
    if (data.severity === 'high' || data.severity === 'critical') {
      this.logger.error(
        `[SECURITY ALERT] ${data.event_type}: ${data.description || 'No description'} | user=${data.user_id || 'unknown'} tenant=${data.tenant_id || 'unknown'} ip=${data.ip_address || 'unknown'}`,
      );
    }
    return result;
  }
  fetchAuditLogs(
    tenantId: string,
    query: SecurityAuditLogPageQueryDto = {},
    scope?: ActorOrganizationScope,
  ) {
    return this.sessions.fetchAuditLogs(tenantId, query, scope);
  }
  fetchLoginAttempts(userId: string, tenantId: string, limit = 20) {
    return this.sessions.fetchLoginAttempts(userId, tenantId, limit);
  }
  logLoginAttempt(data: Prisma.login_attemptsCreateInput) {
    return this.sessions.logLoginAttempt(data);
  }

  // ===== Trusted Devices =====
  fetchTrustedDevices(userId: string) {
    return this.sessions.fetchTrustedDevices(userId);
  }
  addTrustedDevice(data: Prisma.trusted_devicesCreateInput) {
    return this.sessions.addTrustedDevice(data);
  }
  removeTrustedDevice(deviceId: string, userId: string) {
    return this.sessions.removeTrustedDevice(deviceId, userId);
  }

  // ===== MFA =====
  getMFAStatus(userId: string) {
    return this.mfa.getMFAStatus(userId);
  }
  getMFASecret(userId: string) {
    return this.mfa.getMFASecret(userId);
  }
  enableMFA(userId: string, method: string, secret: string) {
    return this.mfa.enableMFA(userId, method, secret);
  }
  disableMFA(userId: string) {
    return this.mfa.disableMFA(userId);
  }
  generateBackupCodes(userId: string, codes: string[]) {
    return this.mfa.generateBackupCodes(userId, codes);
  }
  verifyBackupCode(userId: string, code: string) {
    return this.mfa.verifyBackupCode(userId, code);
  }
  verifyMfaMethodById(callerId: string, mfaId: string) {
    return this.mfa.verifyMfaMethodById(callerId, mfaId);
  }
  removeMfaMethodById(callerId: string, mfaId: string) {
    return this.mfa.removeMfaMethodById(callerId, mfaId);
  }

  // ===== Lockout =====
  async recordLoginAttempt(
    userId: string,
    ip: string,
    success: boolean,
    tenantId?: string,
  ): Promise<void> {
    try {
      await this.lockout.recordLoginAttempt(userId, ip, success, tenantId);
    } catch (error) {
      this.logger.error(
        'recordLoginAttempt failed',
        (error as Error)?.message || error,
      );
    }
  }

  async checkAndLockAccount(
    userId: string,
    ip: string,
  ): Promise<{ locked: boolean }> {
    try {
      return await this.lockout.checkAndLockAccount(userId, ip);
    } catch (error) {
      this.logger.error(
        'checkAndLockAccount failed',
        (error as Error)?.message || error,
      );
      return { locked: false };
    }
  }

  async adminUnlockAccount(
    userId: string,
    adminId: string,
  ): Promise<{ success: boolean }> {
    try {
      return await this.lockout.adminUnlockAccount(userId, adminId);
    } catch (error) {
      this.logger.error(
        'adminUnlockAccount failed',
        (error as Error)?.message || error,
      );
      // justified: envelope intentional — internal service result (no controller
      // exposes this method over HTTP); callers branch on the boolean
      // (SG-29/BDB-12 reviewed).
      return { success: false };
    }
  }
}
