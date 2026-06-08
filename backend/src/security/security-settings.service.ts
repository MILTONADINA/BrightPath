import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** Portal SecuritySettings shape. */
export interface SecuritySettingsView {
  require_mfa: boolean;
  session_timeout_minutes: number;
  password_min_length: number;
  password_require_special: boolean;
  max_login_attempts: number;
  lockout_duration_minutes: number;
  ip_whitelist_enabled: boolean;
}

/** Portal TenantSessionSettings shape (session-policy subset). */
export interface TenantSessionSettingsView {
  max_concurrent_sessions: number;
  session_timeout_minutes: number;
  require_mfa: boolean;
  idle_timeout_minutes: number;
}

const DEFAULT_SESSION_SETTINGS: TenantSessionSettingsView = {
  max_concurrent_sessions: 5,
  session_timeout_minutes: 60,
  require_mfa: false,
  idle_timeout_minutes: 30,
};

/** Portal SessionWithDetails shape (UserSession + display fields). */
export interface SessionWithDetailsView {
  id: string;
  user_id: string;
  ip_address: string;
  user_agent: string;
  device_type: 'desktop' | 'mobile' | 'tablet';
  location?: string;
  is_current: boolean;
  created_at: string;
  last_active_at: string;
  expires_at: string;
  user_name?: string;
  user_email?: string;
  tenant_name?: string;
}

const DEFAULT_SETTINGS: SecuritySettingsView = {
  require_mfa: false,
  session_timeout_minutes: 60,
  password_min_length: 8,
  password_require_special: true,
  max_login_attempts: 5,
  lockout_duration_minutes: 15,
  ip_whitelist_enabled: false,
};

/**
 * SecuritySettingsService — tenant security settings plus the current
 * auth-session lookup. tenant_id/user_id come from the authenticated caller.
 */
@Injectable()
export class SecuritySettingsService {
  constructor(private prisma: PrismaService) {}

  private async tenantOf(userId: string): Promise<string | null> {
    if (!userId) return null;
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? null;
  }

  /** Tenant security settings, falling back to safe defaults. */
  async getSettings(userId: string): Promise<SecuritySettingsView> {
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) return { ...DEFAULT_SETTINGS };
    const row = await this.prisma.tenant_security_settings.findUnique({
      where: { tenant_id: tenantId },
    });
    if (!row) return { ...DEFAULT_SETTINGS };
    return {
      require_mfa: row.require_mfa ?? DEFAULT_SETTINGS.require_mfa,
      session_timeout_minutes:
        row.session_timeout_minutes ?? DEFAULT_SETTINGS.session_timeout_minutes,
      password_min_length:
        row.password_min_length ?? DEFAULT_SETTINGS.password_min_length,
      password_require_special:
        row.password_require_special ??
        DEFAULT_SETTINGS.password_require_special,
      max_login_attempts:
        row.max_login_attempts ?? DEFAULT_SETTINGS.max_login_attempts,
      lockout_duration_minutes:
        row.lockout_duration_minutes ??
        DEFAULT_SETTINGS.lockout_duration_minutes,
      ip_whitelist_enabled: (row.ip_whitelist ?? []).length > 0,
    };
  }

  /**
   * Tenant session-policy subset, derived from tenant_security_settings.
   * Falls back to safe defaults when no tenant/row exists.
   */
  async getSessionSettings(userId: string): Promise<TenantSessionSettingsView> {
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) return { ...DEFAULT_SESSION_SETTINGS };
    const row = await this.prisma.tenant_security_settings.findUnique({
      where: { tenant_id: tenantId },
    });
    if (!row) return { ...DEFAULT_SESSION_SETTINGS };
    const timeout =
      row.session_timeout_minutes ??
      DEFAULT_SESSION_SETTINGS.session_timeout_minutes;
    return {
      max_concurrent_sessions: DEFAULT_SESSION_SETTINGS.max_concurrent_sessions,
      session_timeout_minutes: timeout,
      require_mfa: row.require_mfa ?? DEFAULT_SESSION_SETTINGS.require_mfa,
      // No dedicated idle column; derive a conservative idle window from the
      // absolute timeout (capped at the default) so the portal has a value.
      idle_timeout_minutes: Math.min(
        timeout,
        DEFAULT_SESSION_SETTINGS.idle_timeout_minutes,
      ),
    };
  }

  /**
   * Active sessions for a user, enriched with display fields, scoped to the
   * caller's tenant. Returns [] when the target is outside the caller's tenant
   * (user_sessions has no tenant_id, so we verify via profiles first).
   */
  async getSessionDetails(
    userId: string,
    callerTenantId: string,
  ): Promise<SessionWithDetailsView[]> {
    if (!callerTenantId) return [];
    const target = await this.prisma.profiles.findFirst({
      where: { id: userId, tenant_id: callerTenantId },
      select: {
        full_name: true,
        email: true,
        tenants: { select: { name: true } },
      },
    });
    if (!target) return [];
    const sessions = await this.prisma.user_sessions.findMany({
      where: { user_id: userId, is_active: true },
      orderBy: { last_active_at: 'desc' },
      take: 100,
    });
    return sessions.map((s, idx) => ({
      id: s.id,
      user_id: s.user_id,
      ip_address: s.ip_address ?? '',
      user_agent: s.user_agent ?? '',
      device_type: this.deviceTypeOf(s.user_agent),
      is_current: idx === 0,
      created_at: (s.started_at ?? new Date()).toISOString(),
      last_active_at: (
        s.last_active_at ??
        s.started_at ??
        new Date()
      ).toISOString(),
      expires_at: s.expires_at.toISOString(),
      user_name: target.full_name ?? undefined,
      user_email: target.email ?? undefined,
      tenant_name: target.tenants?.name ?? undefined,
    }));
  }

  /** Coarse device classification from the User-Agent string. */
  private deviceTypeOf(
    userAgent: string | null,
  ): 'desktop' | 'mobile' | 'tablet' {
    const ua = (userAgent ?? '').toLowerCase();
    if (/ipad|tablet/.test(ua)) return 'tablet';
    if (/mobi|android|iphone/.test(ua)) return 'mobile';
    return 'desktop';
  }

  /** Current active session for the caller, or null when none exists. */
  async getCurrentSession(userId: string) {
    if (!userId) return null;
    const session = await this.prisma.user_sessions.findFirst({
      where: { user_id: userId, is_active: true },
      orderBy: { last_active_at: 'desc' },
    });
    if (!session) return null;
    return {
      id: session.id,
      user_id: session.user_id,
      tenant_id: session.tenant_id ?? '',
      access_token: session.session_token,
      expires_at: session.expires_at.toISOString(),
      created_at: (session.started_at ?? new Date()).toISOString(),
    };
  }
}
