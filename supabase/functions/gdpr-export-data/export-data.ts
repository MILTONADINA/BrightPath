import { fetchAllPaginatedRows } from "../_shared/paginated-read.ts";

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
  from: number,
  to: number,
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
    fetchAllPaginatedRows(loaders.loadRoles),
    fetchAllPaginatedRows(loaders.loadNotifications),
    fetchAllPaginatedRows(loaders.loadSessions),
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
