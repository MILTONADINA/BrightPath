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
      created_at: (session.created_at ?? new Date()).toISOString(),
    };
  }
}
