// F1142 — admitted-student rollback ordered against the LIVE foreign keys.
//
// THE BUG: this function used to compensate a failed admitted-student
// provisioning with
//     rollbackProvisionedUser(supabase, { student: studentCreated, role: true,
//                                         profile: true, ... })
// and that shared helper deletes the Auth identity FIRST (auth is its
// irreversible gate) and only then the public rows. The live constraints are
//     profiles.id            -> auth.users.id  ON DELETE CASCADE
//     students.profile_id    -> profiles.id    ON DELETE NO ACTION
// (supabase/migrations/20260117000000_baseline.sql lines 12738 and 13389), so the
// Auth delete cascades into `profiles` and Postgres REJECTS it while the freshly
// inserted `students` row still references that profile. The helper therefore
// stops at its auth gate and throws, leaving Auth + profile + role + student all
// in place while the batch reports the row as failed: the invitee holds an
// undisclosed random password with no setup email, and every retry now dies on
// duplicate Auth creation.
//
// THE FIX: remove the FK-blocking child row BEFORE the auth gate, with the
// durable repair item written first so a crash mid-compensation is still
// reconcilable. Only then hand the remaining resources to the shared helper,
// whose auth delete can now succeed and cascade cleanly.
import {
  beginProvisioningCleanup,
} from "../_shared/provisioning-cleanup-audit.ts";
import {
  type ProvisionedUserResources,
  type ProvisioningCleanupClient,
  makeProvisionedUserNonLoginable,
  ProvisioningRollbackError,
  rollbackProvisionedUser,
} from "../_shared/provisioning-rollback.ts";

/** Reported failed step when the blocking student row could not be removed. */
export const STUDENT_PRE_DELETE_STEP = "students_before_auth";

export interface StudentRollbackDeps {
  begin: typeof beginProvisioningCleanup;
  disable: typeof makeProvisionedUserNonLoginable;
  rollback: typeof rollbackProvisionedUser;
}

const DEFAULT_DEPS: StudentRollbackDeps = {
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
 * Compensate a partially provisioned account, deleting the `students` row before
 * the auth identity so the FK graph permits the cascade.
 *
 * Throws ProvisioningRollbackError exactly like the shared helper, so callers
 * keep their existing failure handling.
 */
export async function rollbackProvisionedUserWithStudent(
  client: ProvisioningCleanupClient,
  resources: ProvisionedUserResources,
  deps: StudentRollbackDeps = DEFAULT_DEPS,
): Promise<void> {
  // No student row was created: nothing blocks the auth gate, so the shared
  // helper's ordering is already correct. Never issue a speculative delete.
  if (!resources.student) {
    await deps.rollback(client, resources);
    return;
  }

  // Durable repair item BEFORE the first destructive step, listing the student
  // row too. The shared helper recomputes the same deterministic id and recovers
  // this exact row, so the work item is written once and resolved once.
  try {
    await deps.begin(client, resources);
  } catch {
    throw new ProvisioningRollbackError(["cleanup_audit"]);
  }

  await deps.disable(client, resources.userId);

  // Doubly scoped exactly like the shared helper's deletes: the service-role
  // client bypasses RLS, so profile_id alone would not be tenant isolation.
  const { data, error } = await client
    .from("students")
    .delete()
    .eq("profile_id", resources.userId)
    .eq("tenant_id", resources.tenantId)
    .select("id");

  // supabase-js resolves failures as { error } and a no-match delete as an empty
  // set — both leave the FK in place, so both must fail loudly instead of
  // proceeding into an auth delete that Postgres will reject anyway.
  if (error || affectedRowCount(data) === 0) {
    console.error(
      "Student row could not be removed before auth cleanup:",
      error ?? "no student row matched this account and tenant",
    );
    // Hand the FULL resource set over so the unresolved repair item still names
    // the student row. That call raises the real blocking step (auth); if it
    // somehow succeeds, the unaccounted student row is still an error.
    await deps.rollback(client, resources);
    throw new ProvisioningRollbackError([STUDENT_PRE_DELETE_STEP]);
  }

  // The blocking row is gone; the shared helper now owns auth + the rest.
  await deps.rollback(client, { ...resources, student: false });
}
