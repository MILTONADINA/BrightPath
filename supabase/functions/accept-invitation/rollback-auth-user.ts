type AuthDeleteError = { message?: string } | null;

export type AuthDeleteClient = {
  auth: {
    admin: {
      deleteUser(
        userId: string,
      ): PromiseLike<{ error: AuthDeleteError }>;
    };
  };
};

/**
 * Delete a just-created Auth identity and confirm the compensation landed.
 *
 * Supabase Auth resolves failures in `{ error }`. Swallowing that result left
 * a loginable identity occupying the invited email after profile/role/finalize
 * failed. A retry then saw an existing account instead of a clean invitation.
 */
export async function deleteCreatedAuthUser(
  client: AuthDeleteClient,
  userId: string,
): Promise<void> {
  const { error } = await client.auth.admin.deleteUser(userId);
  if (error) {
    throw new Error(
      `Invitation auth-user rollback failed for ${userId}: ${
        error.message ?? "unknown"
      }`,
    );
  }
}
