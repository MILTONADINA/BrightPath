import {
  BadRequestException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { PasswordPolicy } from '../auth/password-policy';
import type { KeptSession } from '../auth/session-tracking.helper';

function rejectedPassword() {
  return new BadRequestException({
    code: 'PASSWORD_UPDATE_REJECTED',
    message: 'Password update was rejected.',
  });
}

function unavailablePasswordUpdate() {
  return new ServiceUnavailableException({
    code: 'PASSWORD_UPDATE_UNAVAILABLE',
    message: 'Password could not be updated. Please try again.',
  });
}

/**
 * INV-SEC-058: the forced-change acknowledgement may replace the credential
 * only while profiles.must_change_password is set. Otherwise any live session
 * could rotate its own password without the current credential or a forced
 * change. Fail closed: the flag is read before the Auth write.
 *
 * The signed-in user makes this change, so `keep` names the session that
 * made it: every OTHER session of the identity ends and that one is kept
 * (feature 05 decision 5, `feature-05-auth-ceremonies.md:646`).
 */
export async function rotateForcedPassword(
  usersService: {
    getMustChangePassword(userId: string): Promise<boolean>;
    updateForcedPassword(
      userId: string,
      newPassword: string,
      keep?: KeptSession,
    ): Promise<void>;
  },
  userId: string,
  newPassword: string,
  keep?: KeptSession,
): Promise<void> {
  if (!(await usersService.getMustChangePassword(userId))) {
    throw new ForbiddenException({
      code: 'FORCED_PASSWORD_CHANGE_NOT_PENDING',
      message: 'No forced password change is pending.',
    });
  }
  return usersService.updateForcedPassword(userId, newPassword, keep);
}

/** Rotate the Auth credential before the profile's forced-change flag is cleared. */
export async function updateForcedPassword(
  supabase: SupabaseClient,
  userId: string,
  newPassword: string,
): Promise<void> {
  const policy = PasswordPolicy.validate(newPassword);
  if (!policy.valid) {
    throw new BadRequestException({
      message: 'Password does not meet policy requirements',
      errors: policy.errors,
    });
  }

  let error: { status?: number } | null;
  try {
    // supabase-js resolves with { error }; it does not throw for API failures.
    ({ error } = await supabase.auth.admin.updateUserById(userId, {
      password: newPassword,
    }));
  } catch {
    throw unavailablePasswordUpdate();
  }

  if (!error) return;
  if (typeof error.status === 'number' && error.status < 500) {
    throw rejectedPassword();
  }
  throw unavailablePasswordUpdate();
}
