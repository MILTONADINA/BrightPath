import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  DEFAULT_SESSION_SETTINGS,
  DEFAULT_SETTINGS,
  buildEnforcement,
  SecuritySettingsView,
  TenantSessionSettingsView,
} from './security-settings.types';

export type { SecuritySettingsView, TenantSessionSettingsView };

/** Portal SessionWithDetails shape (UserSession + display fields). */
export interface SessionWithDetailsView {
  id: string;
  user_id: string;
  ip_address: string;
  user_agent: string;
  device_type: 'desktop' | 'mobile' | 'tablet' | 'unknown';
  location?: string;
  is_current: boolean;
  created_at: string;
  last_active_at: string;
  expires_at: string;
  user_name?: string;
  user_email?: string;
  tenant_name?: string;
}

/** Tenant security settings + current auth-session lookup (caller-scoped). */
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
    if (!tenantId)
      return { ...DEFAULT_SETTINGS, enforcement: buildEnforcement() };
    const row = await this.prisma.tenant_security_settings.findUnique({
      where: { tenant_id: tenantId },
    });
    if (!row) return { ...DEFAULT_SETTINGS, enforcement: buildEnforcement() };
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
      enforcement: buildEnforcement(),
    };
  }

  /** Tenant session-policy, read from the same tenant_settings store the PATCH
   *  (/auth/session-settings) writes so saved values round-trip; each field
   *  falls back to a safe default when absent. */
  async getSessionSettings(userId: string): Promise<TenantSessionSettingsView> {
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) return { ...DEFAULT_SESSION_SETTINGS };
    const row = await this.prisma.tenant_settings.findUnique({
      where: {
        tenant_id_setting_category: {
          tenant_id: tenantId,
          setting_category: 'session_settings',
        },
      },
      select: { settings: true },
    });
    const s = (row?.settings ?? {}) as Record<string, unknown>;
    const pick = (k: keyof TenantSessionSettingsView): number => {
      const v = s[k];
      return typeof v === 'number' && Number.isFinite(v)
        ? v
        : DEFAULT_SESSION_SETTINGS[k];
    };
    return {
      idle_timeout_minutes: pick('idle_timeout_minutes'),
      absolute_timeout_hours: pick('absolute_timeout_hours'),
      remember_me_days: pick('remember_me_days'),
      max_concurrent_sessions: pick('max_concurrent_sessions'),
      require_2fa_after_days: pick('require_2fa_after_days'),
    };
  }

  /** Active sessions for a user (display-enriched), scoped by both the target
   *  profile and session tenant; [] when the target is outside it. */
  async getSessionDetails(
    userId: string,
    callerTenantId: string,
    currentSessionId?: string | null,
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
      where: { user_id: userId, tenant_id: callerTenantId, is_active: true },
      orderBy: { last_active_at: 'desc' },
      take: 100,
    });
    return sessions.map((s) => ({
      id: s.id,
      user_id: s.user_id,
      ip_address: s.ip_address ?? '',
      user_agent: s.user_agent ?? '',
      device_type: this.deviceTypeOf(s.user_agent),
      is_current: Boolean(
        currentSessionId && s.session_token === currentSessionId,
      ),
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
  ): 'desktop' | 'mobile' | 'tablet' | 'unknown' {
    const ua = userAgent?.trim().toLowerCase();
    if (!ua) return 'unknown';
    if (/ipad|tablet/.test(ua)) return 'tablet';
    if (/mobi|android|iphone/.test(ua)) return 'mobile';
    if (/windows|macintosh|x11|cros|linux/.test(ua)) return 'desktop';
    return 'unknown';
  }

  /**
   * The CALLER'S OWN session, identified by the `session_id` claim on their JWT.
   *
   * This used to return the user's most-recently-active row. That was harmless
   * only while user_sessions was never written; once it is populated, a user
   * signed in on two devices gets whichever device was active last — so a UI
   * that uses this to mean "this device" would terminate the WRONG session,
   * i.e. sign you out and leave the other one alive. Falls back to
   * most-recently-active only for a token with no session_id (nothing to match).
   */
  async getCurrentSession(userId: string, sessionId?: string | null) {
    if (!userId) return null;
    const session = await this.prisma.user_sessions.findFirst({
      where: {
        user_id: userId,
        is_active: true,
        ...(sessionId ? { session_token: sessionId } : {}),
      },
      orderBy: { last_active_at: 'desc' },
    });
    if (!session) return null;
    return {
      id: session.id,
      user_id: session.user_id,
      tenant_id: session.tenant_id ?? '',
      // NOT a credential. user_sessions.session_token now holds Supabase's
      // `session_id` claim (a UUID identifying the device session), because
      // nothing ever wrote this table before and a session id is what
      // revocation needs to target. Exposing it as `access_token` would invite
      // a caller to send a UUID as a bearer token.
      session_id: session.session_token,
      expires_at: session.expires_at.toISOString(),
      created_at: (session.started_at ?? new Date()).toISOString(),
    };
  }
}
