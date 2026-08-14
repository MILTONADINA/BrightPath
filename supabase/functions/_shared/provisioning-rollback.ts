import {
  beginProvisioningCleanup,
  completeProvisioningCleanup,
} from "./provisioning-cleanup-audit.ts";

export interface CleanupResult {
  data?: Array<{ id?: string }> | { id?: string } | null;
  error?: unknown;
}

export interface ProvisioningCleanupClient {
  // deno-lint-ignore no-explicit-any
  from(table: string): any;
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
 * attempt. A durable repair item is written first, then auth deletion gates all
 * public cleanup: if auth rejects, the tenant rows remain coherent and the
 * email is not left occupied by a rowless identity. Public-table deletes are
 * doubly scoped by the fresh auth id and the caller-derived tenant.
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

  let auditId: string;
  try {
    auditId = await beginProvisioningCleanup(client, resources);
  } catch {
    throw new ProvisioningRollbackError(["cleanup_audit"]);
  }

  // Auth is the irreversible gate. If it cannot be removed, stop before
  // deleting any tenant rows; the unresolved audit remains a durable repair
  // item and the existing email still belongs to a coherent account.
  try {
    const authResult = await client.auth.admin.deleteUser(userId);
    if (authResult?.error) {
      throw new Error("auth delete failed");
    }
  } catch {
    throw new ProvisioningRollbackError(["auth"]);
  }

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
  try {
    await completeProvisioningCleanup(client, auditId, tenantId);
  } catch {
    throw new ProvisioningRollbackError(["cleanup_audit_resolution"]);
  }
}
