import { PrismaService } from '../prisma/prisma.service';

/**
 * Per-tenant lockout thresholds.
 *
 * `tenant_security_settings.max_login_attempts` and `lockout_duration_minutes`
 * were writable through POST /security/settings and echoed back by GET, so a
 * school that configured "lock after 3 attempts for 60 minutes" saw that policy
 * presented as active. The lockout code ignored both columns and used
 * hardcoded 5 / 15 / 30 constants, so the saved policy was decoration.
 *
 * Defaults match the schema defaults (`max_login_attempts Int? @default(5)`,
 * `lockout_duration_minutes Int? @default(15)`) so a tenant that has never
 * opened the settings screen behaves exactly as before.
 */
export interface LockoutPolicy {
  /** Failures inside the window that trigger a lock. */
  maxFailedAttempts: number;
  /** How far back failed attempts are counted. */
  windowMinutes: number;
  /** How long a locked account stays locked before it auto-unlocks. */
  autoUnlockMinutes: number;
}

export const DEFAULT_LOCKOUT_POLICY: LockoutPolicy = {
  maxFailedAttempts: 5,
  windowMinutes: 15,
  autoUnlockMinutes: 30,
};

/**
 * Clamp to a sane range. A tenant that saves 0 (or a negative) would otherwise
 * lock every account on its first failed login — an admin misconfiguration must
 * not become a self-inflicted denial of service — and an absurdly large value
 * would make the control meaningless.
 */
function clamp(
  value: number | null | undefined,
  fallback: number,
  min: number,
  max: number,
) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(Math.max(Math.trunc(value), min), max);
}

/**
 * Resolve the effective lockout policy for the tenant that owns `userId`.
 *
 * Never throws: a settings lookup failure falls back to the defaults rather
 * than skipping the lockout check, because losing the check is the failure mode
 * that matters here.
 */
export async function resolveLockoutPolicy(
  prisma: PrismaService,
  userId: string,
): Promise<LockoutPolicy> {
  try {
    const profile = await prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) return DEFAULT_LOCKOUT_POLICY;

    const settings = await prisma.tenant_security_settings.findUnique({
      where: { tenant_id: profile.tenant_id },
      select: { max_login_attempts: true, lockout_duration_minutes: true },
    });
    if (!settings) return DEFAULT_LOCKOUT_POLICY;

    const lockoutMinutes = clamp(
      settings.lockout_duration_minutes,
      DEFAULT_LOCKOUT_POLICY.autoUnlockMinutes,
      1,
      24 * 60,
    );
    return {
      maxFailedAttempts: clamp(
        settings.max_login_attempts,
        DEFAULT_LOCKOUT_POLICY.maxFailedAttempts,
        1,
        100,
      ),
      // The tenant configures ONE duration; it governs both how far back
      // failures are counted and how long the lock lasts, so "lock for 60
      // minutes after 3 attempts" reads the way an admin expects.
      windowMinutes: lockoutMinutes,
      autoUnlockMinutes: lockoutMinutes,
    };
  } catch {
    return DEFAULT_LOCKOUT_POLICY;
  }
}
