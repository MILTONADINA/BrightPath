export interface CleanupResult {
  error?: unknown;
}

export interface ProvisioningCleanupClient {
  from(table: string): {
    delete(): {
      eq(column: string, value: string): {
        eq(
          column: string,
          value: string,
        ): PromiseLike<CleanupResult>;
      };
    };
  };
  auth: {
    admin: {
      deleteUser(userId: string): PromiseLike<CleanupResult>;
    };
  };
}

export interface ProvisionedUserResources {
  userId: string;
  tenantId: string;
  student?: boolean;
  staff?: boolean;
  guardian?: boolean;
  publicUser?: boolean;
  role?: boolean;
  profile?: boolean;
}

type CleanupStep = {
  name: string;
  run: () => PromiseLike<CleanupResult>;
};

export class ProvisioningRollbackError extends Error {
  constructor(readonly failedSteps: string[]) {
    super(`Provisioning rollback failed for: ${failedSteps.join(", ")}`);
    this.name = "ProvisioningRollbackError";
  }
}

/**
 * Remove only the rows known to have been created by the current provisioning
 * attempt. Public-table deletes are doubly scoped by the fresh auth id and the
 * caller-derived tenant. Auth is last so FK cascades cannot race the explicit
 * dependent-row cleanup.
 *
 * supabase-js resolves failed writes as `{ error }`; it does not throw. Every
 * result is therefore inspected, and a failed step never prevents the later
 * cleanup attempts from running.
 */
export async function rollbackProvisionedUser(
  client: ProvisioningCleanupClient,
  resources: ProvisionedUserResources,
): Promise<void> {
  const { userId, tenantId } = resources;
  const scopedDelete = (
    table: string,
    idColumn: "id" | "user_id" | "profile_id",
  ): PromiseLike<CleanupResult> =>
    client
      .from(table)
      .delete()
      .eq(idColumn, userId)
      .eq("tenant_id", tenantId);

  const steps: CleanupStep[] = [];
  if (resources.student) {
    steps.push({
      name: "students",
      run: () => scopedDelete("students", "profile_id"),
    });
  }
  if (resources.staff) {
    steps.push({
      name: "staff",
      run: () => scopedDelete("staff", "user_id"),
    });
  }
  if (resources.guardian) {
    steps.push({
      name: "guardians",
      run: () => scopedDelete("guardians", "user_id"),
    });
  }
  if (resources.publicUser) {
    steps.push({
      name: "users",
      run: () => scopedDelete("users", "id"),
    });
  }
  if (resources.role) {
    steps.push({
      name: "user_roles",
      run: () => scopedDelete("user_roles", "user_id"),
    });
  }
  if (resources.profile) {
    steps.push({
      name: "profiles",
      run: () => scopedDelete("profiles", "id"),
    });
  }
  steps.push({
    name: "auth",
    run: () => client.auth.admin.deleteUser(userId),
  });

  const failures: string[] = [];
  for (const step of steps) {
    try {
      const result = await step.run();
      if (result?.error) failures.push(step.name);
    } catch {
      failures.push(step.name);
    }
  }
  if (failures.length > 0) {
    throw new ProvisioningRollbackError(failures);
  }
}
