import { Prisma } from '@prisma/client';

/**
 * ADR-012 F18 (threat T11): a native-bound session ended OUTSIDE the native
 * routes (security console, bulk sign-out, lockout, lifecycle and erasure
 * paths) writes one custody row, in the same transaction as the update that
 * ended it.
 *
 * "Native-bound" means the user_sessions row has a native_session_revocations
 * row (native bind writes both). Portal-only rows are not native custody and
 * get no row here.
 *
 * Call it with the transaction client, immediately after the user_sessions
 * update, passing the exact `ended_at` value that update wrote. It records
 * each native-bound row of the user (and tenant, and ids, when given) that is
 * now inactive with that `ended_at`, unless the session already has an
 * accepted ending row (LOGOUT, CAPABILITY_REVOKE or DEVICE_SESSION_REVOKE):
 * a session ends once, so re-ending an ended row writes nothing.
 *
 * The row holds the ended session's own tenant and user, read from the row,
 * never from a request field. It holds no token, capability or digest.
 */
export type NativeSessionEndActor =
  /** The user ended their own session (self-service). */
  | 'SESSION_OWNER'
  /** A tenant administrator ended another user's session. */
  | 'TENANT_ADMINISTRATOR'
  /** The effect of another authorized action (lockout, exit, erasure, ...). */
  | 'SERVER_POLICY';

export interface NativeSessionEnd {
  readonly userId: string;
  /**
   * The tenant predicate of the ending update. `undefined` when that update
   * had none (an identity-wide end); `null` matches rows with no tenant.
   */
  readonly tenantId?: string | null;
  /** The row ids the update was limited to, when it was. */
  readonly sessionIds?: readonly string[];
  /** The exact `ended_at` value the ending update wrote. */
  readonly endedAt: Date;
  readonly actor: NativeSessionEndActor;
}

type RawWriter = Pick<Prisma.TransactionClient, '$executeRaw'>;

/** Returns the number of custody rows written. */
export async function recordNativeSessionEnds(
  tx: RawWriter,
  end: NativeSessionEnd,
): Promise<number> {
  const tenant =
    end.tenantId === undefined
      ? Prisma.empty
      : Prisma.sql`AND s.tenant_id IS NOT DISTINCT FROM ${end.tenantId}::uuid`;
  const ids = end.sessionIds
    ? Prisma.sql`AND s.id = ANY(${[...end.sessionIds]}::uuid[])`
    : Prisma.empty;
  // Each statement reads only the rows its tenant scope can match: a string
  // tenant selects tenant-bound rows, null selects tenant-less rows, and an
  // identity-wide end (no tenant predicate) runs both. A session's tenant never
  // changes, so the "ends once" test reads the table that holds its rows.
  let written = 0;
  if (end.tenantId !== null) {
    written += await tx.$executeRaw(Prisma.sql`
    INSERT INTO public.native_session_custody_events
      (tenant_id, user_id, session_id, event, outcome, actor_class)
    SELECT s.tenant_id, s.user_id, s.id, 'DEVICE_SESSION_REVOKE', 'ACCEPTED', ${end.actor}
      FROM public.user_sessions s
      JOIN public.native_session_revocations r ON r.session_id = s.id
     WHERE s.user_id = ${end.userId}::uuid ${tenant} ${ids}
       AND s.tenant_id IS NOT NULL
       AND s.is_active = false
       AND s.ended_at = ${end.endedAt}::timestamptz
       AND NOT EXISTS (
         SELECT 1 FROM public.native_session_custody_events e
          WHERE e.session_id = s.id AND e.outcome = 'ACCEPTED'
            AND e.event IN ('LOGOUT', 'CAPABILITY_REVOKE', 'DEVICE_SESSION_REVOKE'))`);
  }
  if (typeof end.tenantId !== 'string') {
    written += await tx.$executeRaw(Prisma.sql`
    INSERT INTO public.native_session_custody_unscoped_events
      (user_id, session_id, event, outcome, actor_class)
    SELECT s.user_id, s.id, 'DEVICE_SESSION_REVOKE', 'ACCEPTED', ${end.actor}
      FROM public.user_sessions s
      JOIN public.native_session_revocations r ON r.session_id = s.id
     WHERE s.user_id = ${end.userId}::uuid ${tenant} ${ids}
       AND s.tenant_id IS NULL
       AND s.is_active = false
       AND s.ended_at = ${end.endedAt}::timestamptz
       AND NOT EXISTS (
         SELECT 1 FROM public.native_session_custody_unscoped_events e
          WHERE e.session_id = s.id AND e.outcome = 'ACCEPTED'
            AND e.event IN ('LOGOUT', 'CAPABILITY_REVOKE', 'DEVICE_SESSION_REVOKE'))`);
  }
  return written;
}
