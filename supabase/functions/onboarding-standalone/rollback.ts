type SupabaseError = { message?: string } | null;

// deno-lint-ignore no-explicit-any
type RollbackClient = { from(table: string): any };

/**
 * Undo the tenant bootstrap in FK-safe order and confirm every compensation.
 *
 * A resolved profile-reset error used to be ignored. The user then retained a
 * tenant_id but had no role, so the re-onboard guard returned 409 forever.
 */
export async function rollbackStandaloneOnboarding(
  client: RollbackClient,
  params: {
    tenantId: string;
    userId: string;
    resetProfile: boolean;
  },
): Promise<void> {
  if (params.resetProfile) {
    const { error: profileError } = await client
      .from("profiles")
      .update({ tenant_id: null, onboarding_complete: false })
      .eq("id", params.userId);
  if (profileError) {
      throw rollbackError("profile reset", profileError);
    }
  }

  const { error: tenantError } = await client
    .from("tenants")
    .delete()
    .eq("id", params.tenantId);
  if (tenantError) {
    throw rollbackError("tenant delete", tenantError);
  }
}

function rollbackError(
  step: string,
  error: SupabaseError,
): Error {
  return new Error(
    `Standalone onboarding rollback ${step} failed: ${
      error?.message ?? "unknown"
    }`,
  );
}
