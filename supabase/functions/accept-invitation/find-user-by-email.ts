// Existing-account lookup for accept-invitation.
//
// supabase-js v2's GoTrueAdminApi exposes NO getUserByEmail method (only
// getUserById / listUsers / createUser / updateUserById / deleteUser /
// inviteUserByEmail / generateLink). The previous code called the non-existent
// admin.getUserByEmail(), which threw a TypeError on every invocation and made
// the function return a generic 500 for ALL requests.
//
// This helper resolves the invited email to an existing account by paginating
// admin.listUsers() and matching the email case-insensitively — the supported
// v2 way. It is parameterised over a minimal lister so it can be unit-tested
// without a live Supabase client.

export interface AdminUser {
  id: string;
  email?: string | null;
}

export interface ListUsersPage {
  users: AdminUser[];
  // supabase-js returns nextPage as a number (or null when exhausted).
  nextPage?: number | null;
}

export interface ListUsersResult {
  data: ListUsersPage | null;
  error: { message: string } | null;
}

export type ListUsersFn = (params: {
  page: number;
  perPage: number;
}) => Promise<ListUsersResult>;

const PER_PAGE = 200;
// Hard cap so a hostile/huge directory can't make us page forever.
const MAX_PAGES = 50;

/**
 * Find the existing auth user whose email matches `email` (case-insensitive),
 * or null if none exists. Paginates the admin user list using the supported
 * v2 listUsers API.
 *
 * Throws if listUsers reports an error, so the caller can surface a real
 * failure instead of silently treating it as "no existing user" (which would
 * wrongly fall through to the create-user branch and duplicate the account).
 */
export async function findUserByEmail(
  listUsers: ListUsersFn,
  email: string,
): Promise<AdminUser | null> {
  const target = email.trim().toLowerCase();
  if (!target) return null;

  for (let page = 1; page <= MAX_PAGES; page++) {
    const { data, error } = await listUsers({ page, perPage: PER_PAGE });
    if (error) {
      throw new Error(`Failed to list users: ${error.message}`);
    }
    const users = data?.users ?? [];
    const match = users.find(
      (u) => (u.email ?? "").trim().toLowerCase() === target,
    );
    if (match) return match;

    // Stop when the API signals no further pages, or a short page implies the end.
    const hasNext =
      (typeof data?.nextPage === "number" && data.nextPage > page) ||
      users.length === PER_PAGE;
    if (!hasNext) break;
  }

  return null;
}
