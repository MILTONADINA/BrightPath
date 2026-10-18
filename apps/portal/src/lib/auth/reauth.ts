/**
 * Re-authentication Service
 * Phase 1: Step-up re-auth for sensitive actions
 */

import { supabase } from "@/lib/auth/supabase-client"; // auth only
import { backendApi } from "@/lib/api/backendApi";
import { updateLastReauth, isReauthRequired } from "./usernameAuth";
import { isBffWebSessionMode } from "./web-session/mode";
import { CeremonyFailureError } from "./web-session/ceremony-copy";
import { reauthenticateWebSession } from "./web-session/password-change";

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

/**
 * Perform re-authentication
 */
export async function performReauth(
  password: string
): Promise<ReauthResult> {
  try {
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error || !user) {
      return {
        required: true,
        success: false,
        error: 'Not authenticated'
      };
    }

    if (isBffWebSessionMode()) {
      // INV-SEC-030: one NestJS transition proves the password and records the
      // proof on THIS session; the browser never signs in again.
      try {
        await reauthenticateWebSession(password);
      } catch (reauthError: unknown) {
        return {
          required: true,
          success: false,
          error: reauthError instanceof CeremonyFailureError ? reauthError.message : 'Invalid password'
        };
      }
    } else {
      // Get user email from auth user (email is available on the auth user object)
      const email = user.email;

      if (!email) {
        return {
          required: true,
          success: false,
          error: 'User email not found'
        };
      }

      // Verify password by attempting sign in (auth call - allowed)
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (signInError) {
        return {
          required: true,
          success: false,
          error: 'Invalid password'
        };
      }
    }

    // Update last reauth timestamp
    await updateLastReauth(user.id);

    return {
      required: false,
      success: true
    };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Reauth error:', error);
    const message = error instanceof Error ? error.message : 'Re-authentication failed';
    return {
      required: true,
      success: false,
      error: message
    };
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
