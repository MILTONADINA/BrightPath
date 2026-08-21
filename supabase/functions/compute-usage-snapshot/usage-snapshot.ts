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

export interface UsageSnapshot {
  tenant_id: string;
  students: number;
  staff: number;
  users: number;
  computed_at: string;
  limits: {
    max_students: number;
    max_staff: number;
    max_storage_gb: number;
  };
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
    limits: {
      max_students: 1000,
      max_staff: 100,
      max_storage_gb: 50,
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
