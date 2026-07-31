import { SupabaseClient } from '@supabase/supabase-js';

export class AuthUserRollbackError extends Error {
  constructor() {
    super('Provisioned auth user rollback could not be confirmed');
    this.name = 'AuthUserRollbackError';
  }
}

/**
 * Delete an auth user created by the current request and confirm Supabase
 * accepted the compensation. Auth Admin resolves failures as `{ error }`, so a
 * bare `await deleteUser(...)` is not evidence that the user was removed.
 */
export async function rollbackProvisionedAuthUser(
  supabase: SupabaseClient,
  userId: string,
): Promise<void> {
  try {
    const result = await supabase.auth.admin.deleteUser(userId);
    if (!result || result.error !== null) throw new AuthUserRollbackError();
  } catch (error) {
    if (error instanceof AuthUserRollbackError) throw error;
    throw new AuthUserRollbackError();
  }
}
