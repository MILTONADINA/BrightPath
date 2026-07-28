import type { SecurityService } from './security.service';

/**
 * End every session EXCEPT the caller's, picking the filter that matches the
 * identifier kind actually available.
 *
 * user_sessions carries two identifiers and they are NOT interchangeable:
 *   id            — DB-generated uuid (what the portal's device manager posts)
 *   session_token — Supabase's `session_id` JWT claim
 *
 * Handing the claim to the id-keyed filter builds `id: { not: <a token> }`,
 * which excludes nothing, so the caller's own row is deactivated and
 * SupabaseStrategy 401s their next request. That shipped on the password-change
 * path, where the portal sends no body at all — so the claim fallback fired for
 * every real user and signed them out the moment they set a new password.
 */
export async function terminateOtherSessionsPreservingCaller(
  security: Pick<
    SecurityService,
    | 'executeTerminateAllOtherSessions'
    | 'executeTerminateAllOtherSessionsByToken'
    | 'terminateAllSessions'
  >,
  args: { userId: string; rowId: string | null; sessionToken: string | null },
): Promise<void> {
  if (args.rowId) {
    await security.executeTerminateAllOtherSessions(args.userId, args.rowId);
    return;
  }
  if (args.sessionToken) {
    await security.executeTerminateAllOtherSessionsByToken(
      args.userId,
      args.sessionToken,
    );
    return;
  }
  // Nothing identifies the caller's session, so nothing can be preserved.
  await security.terminateAllSessions(args.userId);
}
