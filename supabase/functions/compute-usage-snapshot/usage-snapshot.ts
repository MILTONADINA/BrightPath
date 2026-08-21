import { calendarDayInTimeZone } from "../_shared/tenant-calendar.ts";

export interface UsageCountResult {
  count: number | null;
  error: unknown;
}

export interface UsagePersistResult {
  id: string | null;
  error: unknown;
}

export interface UsageSnapshotDependencies {
  countStudents(): Promise<UsageCountResult>;
  countStaff(): Promise<UsageCountResult>;
  countUsers(): Promise<UsageCountResult>;
  persist(row: Record<string, unknown>): Promise<UsagePersistResult>;
}

/**
 * The tenant's OWN provisioned limits, read from `tenants` by the caller.
 * Nullable because both columns are `Int?` — a tenant with no recorded limit
 * reports null, never a stand-in number.
 *
 * `max_storage_gb` is deliberately absent: no such column exists on `tenants`
 * (baseline migration.sql:6740-6742 has max_schools / max_students / max_staff
 * only), and storage quotas live on the plan catalogue, not the tenant row. The
 * old response hard-coded 50 next to two other invented figures.
 */
export interface TenantUsageLimits {
  max_students: number | null;
  max_staff: number | null;
}

export interface UsageSnapshot {
  tenant_id: string;
  students: number;
  staff: number;
  users: number;
  computed_at: string;
  limits: TenantUsageLimits;
}

function errorDetail(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return String(error);
}

function requireCount(
  label: string,
  result: UsageCountResult,
): number {
  if (result.error || result.count === null) {
    throw new Error(
      `${label} count failed: ${
        result.error ? errorDetail(result.error) : "count unavailable"
      }`,
    );
  }
  return result.count;
}

/**
 * Compute the billing snapshot and durably persist it before reporting success.
 * Query failures must never turn into billable zeroes, and a write failure must
 * reject so the HTTP handler returns 5xx instead of a false success.
 */
export async function computeAndPersistUsageSnapshot(
  tenantId: string,
  dependencies: UsageSnapshotDependencies,
  now = new Date(),
  timeZone = "UTC",
  limits: TenantUsageLimits = { max_students: null, max_staff: null },
): Promise<UsageSnapshot> {
  const [studentResult, staffResult, userResult] = await Promise.all([
    dependencies.countStudents(),
    dependencies.countStaff(),
    dependencies.countUsers(),
  ]);
  const students = requireCount("students", studentResult);
  const staff = requireCount("staff", staffResult);
  const users = requireCount("users", userResult);
  const computedAt = now.toISOString();

  const snapshot: UsageSnapshot = {
    tenant_id: tenantId,
    students,
    staff,
    users,
    computed_at: computedAt,
    // INV-TRUTH-002 (F1152): these were the literals 1000 / 100 / 50, which
    // contradicted the tenant's own stored limits (DEFAULT 100 / 20) on every
    // default tenant — the same response simultaneously reported a usage count
    // and a limit it had invented. They now come from the caller's `tenants`
    // row; a tenant with no recorded limit reports null, not a number.
    limits: {
      max_students: limits.max_students,
      max_staff: limits.max_staff,
    },
  };

  const persisted = await dependencies.persist({
    tenant_id: tenantId,
    // snapshot_date is a SQL DATE. The old UTC slice assigned activity near
    // midnight to the wrong billing day for tenants east/west of UTC.
    snapshot_date: calendarDayInTimeZone(now, timeZone),
    active_students: students,
    active_staff: staff,
    updated_at: computedAt,
  });
  if (persisted.error) {
    throw new Error(
      `usage snapshot persist failed: ${errorDetail(persisted.error)}`,
    );
  }
  if (!persisted.id) {
    throw new Error(
      "usage snapshot persist failed: write returned no snapshot row",
    );
  }

  return snapshot;
}
