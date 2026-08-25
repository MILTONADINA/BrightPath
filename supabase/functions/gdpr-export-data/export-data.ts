import {
  assertMaterializationWithinLimit,
  EDGE_MATERIALIZATION_MAX_ROWS,
} from "../_shared/materialization-limit.ts";

export interface ExportUser {
  id: string;
  email?: string;
  created_at?: string;
}

interface ReadResult<T> {
  data: T | null;
  error: unknown;
}

type PageLoader<T> = (
  afterId: string | null,
  limit: number,
) => PromiseLike<ReadResult<T[]>>;

export interface GdprExportLoaders {
  loadProfile: () => PromiseLike<ReadResult<Record<string, unknown>>>;
  loadRoles: PageLoader<Record<string, unknown>>;
  loadNotifications: PageLoader<Record<string, unknown>>;
  loadSessions: PageLoader<Record<string, unknown>>;
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error);
}

export async function fetchAllGdprRows<T extends Record<string, unknown>>(
  loadPage: PageLoader<T>,
  pageSize = 500,
  limit: number = EDGE_MATERIALIZATION_MAX_ROWS,
): Promise<T[]> {
  const rows: T[] = [];
  let afterId: string | null = null;
  for (;;) {
    // Cursor convention: `afterId` names the last RETURNED row, so the next
    // query must be EXCLUSIVE (`id > afterId`). Using `>=` would duplicate the
    // boundary forever. A first-unreturned cursor would require an inclusive
    // query, but this reader never emits that alternate convention.
    const page = await loadPage(afterId, pageSize);
    if (page.error) {
      throw new Error(
        `GDPR keyset query failed: ${errorText(page.error)}`,
      );
    }
    const batch = page.data ?? [];
    if (batch.length > pageSize) {
      throw new Error("GDPR keyset query exceeded its page limit");
    }
    // The database page size is not a bound on the accumulated export.
    // Refuse the incoming page before retaining any of it in memory.
    assertMaterializationWithinLimit(
      rows.length,
      batch.length,
      "GDPR personal-data collection",
      limit,
    );
    let previousId = afterId;
    for (const row of batch) {
      const id = row.id;
      if (
        typeof id !== "string" || !id ||
        (previousId !== null && id <= previousId)
      ) {
        throw new Error(
          "GDPR keyset query returned a missing or non-increasing id",
        );
      }
      rows.push(row);
      previousId = id;
    }
    if (batch.length < pageSize) return rows;
    afterId = previousId;
  }
}

export async function collectGdprExportData(
  user: ExportUser,
  loaders: GdprExportLoaders,
  exportedAt: string,
) {
  const profileResult = await loaders.loadProfile();
  if (profileResult.error) {
    throw new Error(
      `GDPR profile query failed: ${errorText(profileResult.error)}`,
    );
  }

  const [roles, notifications, sessions] = await Promise.all([
    fetchAllGdprRows(loaders.loadRoles),
    fetchAllGdprRows(loaders.loadNotifications),
    fetchAllGdprRows(loaders.loadSessions),
  ]);

  return {
    user: {
      id: user.id,
      email: user.email,
      created_at: user.created_at,
    },
    profile: profileResult.data,
    roles,
    notifications,
    sessions,
    exported_at: exportedAt,
  };
}
