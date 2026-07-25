import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Which user_security_preferences toggles the BACKEND actually enforces.
 * Follows the security-enforcement.ts precedent: every toggle below is
 * persisted and echoed back, so the portal presented them all as active while
 * the backend read none of them. Rather than let the UI infer enforcement from
 * "the value saved", the API states it explicitly. This is a property of the
 * CODE, not of a user's row — when a consumer for a toggle lands, flip its
 * flag here in the same change.
 */
export interface UserSecurityPreferencesEnforcement {
  /** No backend component sends a "new login" notification yet. */
  login_alerts: boolean;
  /** No backend component sends a password-change notification yet. */
  password_change_alerts: boolean;
  /** No backend component sends security-alert notifications yet. */
  security_alerts: boolean;
  /** No read path consults profile_visibility. */
  profile_visibility: boolean;
  /** No read path consults data_sharing_enabled / analytics_tracking_enabled. */
  data_sharing: boolean;
  analytics_tracking: boolean;
  /** Idle auto-logout is applied by the portal client, not the backend. */
  auto_logout: boolean;
  /** Real MFA is MfaPolicyGuard over verified Supabase factors, not this row. */
  two_factor: boolean;
  notes: string[];
}

export const PREFERENCES_ENFORCEMENT: Readonly<UserSecurityPreferencesEnforcement> =
  Object.freeze({
    login_alerts: false,
    password_change_alerts: false,
    security_alerts: false,
    profile_visibility: false,
    data_sharing: false,
    analytics_tracking: false,
    auto_logout: false,
    two_factor: false,
    notes: [
      'No backend component sends login, password-change, or security alert ' +
        'notifications yet, so the three alert toggles have no effect until ' +
        'that sender exists.',
      'auto_logout_enabled and session_timeout_minutes are applied by the ' +
        'portal client; the backend does not terminate sessions (access-token ' +
        'lifetime is governed by Supabase Auth).',
      'profile_visibility, data_sharing_enabled and analytics_tracking_enabled ' +
        'are stored but no read path consults them yet.',
      'Mandatory MFA is enforced by MfaPolicyGuard over verified Supabase Auth ' +
        'factors; the two_factor_enabled toggle here is informational.',
    ],
  });

/** Per-user security & privacy preferences view returned to the portal. */
export interface UserSecurityPreferencesView {
  two_factor_enabled: boolean;
  two_factor_method: 'sms' | 'email' | 'authenticator';
  session_timeout_minutes: number;
  auto_logout_enabled: boolean;
  remember_device_enabled: boolean;
  profile_visibility: 'private' | 'school' | 'public';
  data_sharing_enabled: boolean;
  analytics_tracking_enabled: boolean;
  login_alerts_enabled: boolean;
  password_change_alerts_enabled: boolean;
  security_alerts_enabled: boolean;
  /** Honest server-side enforcement status for the toggles above. */
  enforcement: UserSecurityPreferencesEnforcement;
}

/** Writable subset — `enforcement` is computed, never persisted. */
export type UserSecurityPreferencesPatch = Partial<
  Omit<UserSecurityPreferencesView, 'enforcement'>
>;

const DEFAULTS: Omit<UserSecurityPreferencesView, 'enforcement'> = {
  two_factor_enabled: false,
  two_factor_method: 'sms',
  session_timeout_minutes: 30,
  auto_logout_enabled: true,
  remember_device_enabled: true,
  profile_visibility: 'school',
  data_sharing_enabled: false,
  analytics_tracking_enabled: true,
  login_alerts_enabled: true,
  password_change_alerts_enabled: true,
  security_alerts_enabled: true,
};

type PrefRow = Record<string, unknown>;

/**
 * SecurityPreferencesService — the caller's OWN security preferences. Distinct
 * from the tenant password policy (SecuritySettingsService). user_id/tenant_id
 * are always resolved from the authenticated caller, never from the request.
 */
@Injectable()
export class SecurityPreferencesService {
  constructor(private prisma: PrismaService) {}

  private async tenantOf(userId: string): Promise<string | null> {
    if (!userId) return null;
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? null;
  }

  private toView(row: PrefRow | null): UserSecurityPreferencesView {
    if (!row) return { ...DEFAULTS, enforcement: PREFERENCES_ENFORCEMENT };
    return {
      enforcement: PREFERENCES_ENFORCEMENT,
      two_factor_enabled:
        (row.two_factor_enabled as boolean) ?? DEFAULTS.two_factor_enabled,
      two_factor_method:
        (row.two_factor_method as UserSecurityPreferencesView['two_factor_method']) ??
        DEFAULTS.two_factor_method,
      session_timeout_minutes:
        (row.session_timeout_minutes as number) ??
        DEFAULTS.session_timeout_minutes,
      auto_logout_enabled:
        (row.auto_logout_enabled as boolean) ?? DEFAULTS.auto_logout_enabled,
      remember_device_enabled:
        (row.remember_device_enabled as boolean) ??
        DEFAULTS.remember_device_enabled,
      profile_visibility:
        (row.profile_visibility as UserSecurityPreferencesView['profile_visibility']) ??
        DEFAULTS.profile_visibility,
      data_sharing_enabled:
        (row.data_sharing_enabled as boolean) ?? DEFAULTS.data_sharing_enabled,
      analytics_tracking_enabled:
        (row.analytics_tracking_enabled as boolean) ??
        DEFAULTS.analytics_tracking_enabled,
      login_alerts_enabled:
        (row.login_alerts_enabled as boolean) ?? DEFAULTS.login_alerts_enabled,
      password_change_alerts_enabled:
        (row.password_change_alerts_enabled as boolean) ??
        DEFAULTS.password_change_alerts_enabled,
      security_alerts_enabled:
        (row.security_alerts_enabled as boolean) ??
        DEFAULTS.security_alerts_enabled,
    };
  }

  /** The caller's preferences, falling back to safe defaults. */
  async getPreferences(userId: string): Promise<UserSecurityPreferencesView> {
    if (!userId) return { ...DEFAULTS, enforcement: PREFERENCES_ENFORCEMENT };
    const row = await this.prisma.user_security_preferences.findFirst({
      where: { user_id: userId, deleted_at: null },
    });
    return this.toView(row);
  }

  /** Upsert the caller's own preferences and return the persisted view. */
  async updatePreferences(
    userId: string,
    patch: UserSecurityPreferencesPatch,
  ): Promise<UserSecurityPreferencesView> {
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    // `enforcement` is computed, not a column — never let it reach the upsert.
    const { enforcement: _computed, ...data } =
      patch as UserSecurityPreferencesPatch & {
        enforcement?: unknown;
      };
    const row = await this.prisma.user_security_preferences.upsert({
      where: { user_id: userId },
      update: { ...data, deleted_at: null, updated_at: new Date() },
      create: { tenant_id: tenantId, user_id: userId, ...data },
    });
    return this.toView(row);
  }
}
