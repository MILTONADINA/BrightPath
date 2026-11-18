/**
 * Re-authentication Service
 * Phase 1: Step-up re-auth for sensitive actions
 */

import { backendApi } from "@/lib/api/backendApi";
import {
  currentWebSessionPrincipal,
  webSessionLogin,
  webSessionLogout,
} from "@/lib/api/auth/web-session";
import { getUser } from "./authService";
import { updateLastReauth, isReauthRequired } from "./usernameAuth";
import {
  elevateBffSession,
  type BffElevationInput,
} from "@/lib/web-session/bff-elevation";
import { PROVIDER_AUTH_DISABLED_MESSAGE } from "@/lib/web-session/provider-auth-gate";

export interface ReauthResult {
  required: boolean;
  success?: boolean;
  error?: string;
}

/**
 * Check if action requires re-authentication
 */
export async function checkReauthRequired(
  userId: string,
  actionType: 'view' | 'modify',
  entityType: string
): Promise<boolean> {
  try {
    // Always check last reauth time
    const required = await isReauthRequired(userId);

    // Log the check
    if (required) {
      await logSensitiveAction(actionType, entityType, null);
    }

    return required;
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Check reauth error:', error);
    return true; // Fail safe
  }
}

/** Second factor and purpose the NestJS elevation ceremony needs (feature 42). */
export type ReauthElevation = Omit<BffElevationInput, "password">;

/**
 * Feature 42 FR-002: step-up for one purpose is the NestJS elevation ceremony
 * (current password + TOTP); there is no weaker browser provider fallback.
 */
async function performBffElevation(
  password: string,
  elevation: ReauthElevation,
): Promise<ReauthResult> {
  const outcome = await elevateBffSession({ ...elevation, password });
  if (outcome.kind === "elevated") return { required: false, success: true };
  const error =
    outcome.kind === "rate_limited"
      ? "Too many attempts. Please wait and try again."
      : outcome.kind === "unavailable"
        ? PROVIDER_AUTH_DISABLED_MESSAGE
        : "Re-authentication failed";
  return { required: true, success: false, error };
}

/**
 * Perform re-authentication (FR-011): the fresh password proof goes through
 * the NestJS BFF login ceremony, never a browser provider call. The rotated
 * session must belong to the SAME principal; otherwise the new session is
 * revoked at once and the step-up fails (no identity switch by re-auth).
 */
export async function performReauth(
  password: string,
  elevation?: ReauthElevation,
): Promise<ReauthResult> {
  if (elevation) return performBffElevation(password, elevation);
  const failed = (error: string): ReauthResult => ({ required: true, success: false, error });
  try {
    const before = currentWebSessionPrincipal();
    const user = await getUser();
    if (!before || !user) return failed('Not authenticated');
    if (!user.email) return failed('User email not found');

    let after;
    try {
      after = await webSessionLogin(user.email, password);
    } catch {
      return failed('Invalid password');
    }
    if (after.userId !== before.userId) {
      await webSessionLogout().catch(() => undefined);
      return failed('Re-authentication failed');
    }

    // Record the fresh proof server-side through the cookie session.
    await updateLastReauth(after.userId);
    return { required: false, success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Reauth error:', error instanceof Error ? error.name : 'unknown');
    return failed('Re-authentication failed');
  }
}

/**
 * Log sensitive action (for audit trail)
 */
export async function logSensitiveAction(
  actionType: 'view' | 'modify',
  entityType: string,
  entityId: string | null
): Promise<void> {
  try {
    await backendApi.post('/security/sensitive-action-log', {
      action_type: actionType,
      entity_type: entityType,
      entity_id: entityId,
    });
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Log sensitive action error:', error);
  }
}

/**
 * Sensitive entity types that require re-auth
 */
export const SENSITIVE_ENTITIES = {
  STUDENT_BIODATA: 'student_biodata',
  MEDICAL_NOTES: 'medical_notes',
  FINANCIAL_BALANCE: 'financial_balance',
  STAFF_SALARY: 'staff_salary',
  GRADES_UNPUBLISHED: 'grades_unpublished',
  GUARDIAN_CONTACTS: 'guardian_contacts',
  ROLE_CHANGE: 'role_change',
  GRADE_OVERRIDE: 'grade_override',
  FEE_WAIVER: 'fee_waiver',
  ATTENDANCE_EDIT: 'attendance_edit'
} as const;

/**
 * Check if entity type is sensitive
 */
export function isSensitiveEntity(entityType: string): boolean {
  return Object.values(SENSITIVE_ENTITIES).includes(entityType as typeof SENSITIVE_ENTITIES[keyof typeof SENSITIVE_ENTITIES]);
}
