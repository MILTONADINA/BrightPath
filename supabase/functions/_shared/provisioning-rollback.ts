import {
  beginProvisioningCleanup,
  completeProvisioningCleanup,
} from "./provisioning-cleanup-audit.ts";

export interface CleanupResult {
  // Auth Admin and PostgREST return different data shapes; rollback decisions
  // inspect only `error`, while row-counting sites narrow `data` at runtime.
  data?: unknown;
  error?: unknown;
}

export interface ProvisioningCleanupClient {
  // deno-lint-ignore no-explicit-any
  from(table: string): any;
  auth: {
    admin: {
      updateUserById(
        userId: string,
        attributes: { ban_duration: string },
      ): PromiseLike<CleanupResult>;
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

export const PROVISIONING_BAN_DURATION = "876000h";

function authUserIsAbsent(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const value = error as {
    code?: unknown;
    status?: unknown;
    message?: unknown;
  };
  return value.status === 404 || value.code === "user_not_found" ||
    String(value.message ?? "").toLowerCase().includes("user not found");
}

/** Prove the fresh identity cannot log in before deleting a domain child. */
export async function makeProvisionedUserNonLoginable(
  client: ProvisioningCleanupClient,
  userId: string,
): Promise<void> {
  try {
    const result = await client.auth.admin.updateUserById(userId, {
      ban_duration: PROVISIONING_BAN_DURATION,
    });
    if (result?.error && !authUserIsAbsent(result.error)) {
      throw new Error("auth disable failed");
    }
  } catch (error) {
    if (!authUserIsAbsent(error)) {
      throw new ProvisioningRollbackError(["auth_disable"]);
    }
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

  await makeProvisionedUserNonLoginable(client, userId);

  // Auth is the irreversible gate. If it cannot be removed, stop before
  // deleting any tenant rows; the unresolved audit remains a durable repair
  // item and the existing email still belongs to a coherent account.
  try {
    const authResult = await client.auth.admin.deleteUser(userId);
    if (authResult?.error && !authUserIsAbsent(authResult.error)) {
      throw new Error("auth delete failed");
    }
  } catch (error) {
    if (!authUserIsAbsent(error)) {
      throw new ProvisioningRollbackError(["auth"]);
    }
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

// ---------------------------------------------------------------------------
// Staff rollback, ordered against the LIVE foreign keys.
//
// THE BUG: staff provisioning compensated with
//     rollbackProvisionedUser(supabase, { staff: true, publicUser: true,
//                                         role: true, profile: true, ... })
// and the helper above deletes the Auth identity FIRST (auth is its irreversible
// gate), only then the public rows. The live constraints are
//     profiles.id         -> auth.users.id ON DELETE CASCADE
//     staff.profile_id    -> profiles.id   ON DELETE NO ACTION
// (supabase/migrations/20260117000000_baseline.sql lines 12738 and 13023 — the
// same shape as students_profile_id_fkey at line 13389), and the staff row is
// written with profile_id = the new auth id. So the Auth delete cascades into
// `profiles` and Postgres REJECTS it while that staff row still references the
// profile: the helper stops at its auth gate with ProvisioningRollbackError
// (["auth"]) and leaves auth + profile + role + public user + staff all in
// place while the batch reports the row as failed. The invitee holds an
// undisclosed random password with no setup email, and every retry dies on
// duplicate Auth creation.
//
// THE FIX: remove the FK-blocking child row BEFORE the auth gate, with the
// durable repair item written first so a crash mid-compensation is still
// reconcilable. Only then hand the remaining resources to the helper above,
// whose auth delete can now succeed and cascade cleanly.
// ---------------------------------------------------------------------------

/** Reported failed step when the blocking staff row could not be removed. */
export const STAFF_PRE_DELETE_STEP = "staff_before_auth";

export interface StaffRollbackDeps {
  begin: typeof beginProvisioningCleanup;
  disable: typeof makeProvisionedUserNonLoginable;
  rollback: typeof rollbackProvisionedUser;
}

const DEFAULT_STAFF_DEPS: StaffRollbackDeps = {
  begin: beginProvisioningCleanup,
  disable: makeProvisionedUserNonLoginable,
  rollback: rollbackProvisionedUser,
};

function affectedRowCount(data: unknown): number {
  if (Array.isArray(data)) return data.length;
  if (data && typeof data === "object") return 1;
  return 0;
}

/**
 * Compensate a partially provisioned staff account, deleting the `staff` row
 * before the auth identity so the FK graph permits the cascade.
 *
 * Throws ProvisioningRollbackError exactly like rollbackProvisionedUser, so
 * callers keep their existing failure handling.
 */
export async function rollbackProvisionedUserWithStaff(
  client: ProvisioningCleanupClient,
  resources: ProvisionedUserResources,
  deps: StaffRollbackDeps = DEFAULT_STAFF_DEPS,
): Promise<void> {
  // No staff row was created: nothing blocks the auth gate, so the shared
  // ordering is already correct. Never issue a speculative delete.
  if (!resources.staff) {
    await deps.rollback(client, resources);
    return;
  }

  // Durable repair item BEFORE the first destructive step, listing the staff
  // row too. beginProvisioningCleanup derives its id from tenant + user only,
  // so the later call inside rollbackProvisionedUser recovers this exact row:
  // the work item is written once and resolved once.
  try {
    await deps.begin(client, resources);
  } catch {
    throw new ProvisioningRollbackError(["cleanup_audit"]);
  }

  await deps.disable(client, resources.userId);

  // Doubly scoped exactly like every cleanup delete: the service-role client
  // bypasses RLS, so profile_id alone would not be tenant isolation.
  // profile_id is the column whose FK blocks the profiles cascade.
  const { data, error } = await client
    .from("staff")
    .delete()
    .eq("profile_id", resources.userId)
    .eq("tenant_id", resources.tenantId)
    .select("id");

  // supabase-js resolves failures as { error } and a no-match delete as an
  // empty set — both leave the FK in place, so both must fail loudly instead of
  // proceeding into an auth delete that Postgres will reject anyway.
  if (error || affectedRowCount(data) === 0) {
    console.error(
      "Staff row could not be removed before auth cleanup:",
      error ?? "no staff row matched this account and tenant",
    );
    // Hand the FULL resource set over so the unresolved repair item still names
    // the staff row. That call raises the real blocking step (auth); if it
    // somehow succeeds, the unaccounted staff row is still an error.
    await deps.rollback(client, resources);
    throw new ProvisioningRollbackError([STAFF_PRE_DELETE_STEP]);
  }

  // The blocking row is gone; rollbackProvisionedUser now owns auth + the rest.
  await deps.rollback(client, { ...resources, staff: false });
}
