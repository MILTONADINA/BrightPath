import { PrismaService } from '../prisma/prisma.service';

/**
 * INV-CONTRACT-008 — an APPLIED-schema store for the session-bound re-auth proof.
 *
 * The step-up design writes the proof to `public.session_reauth_proofs`, which
 * exists only in `supabase/migrations/20260817012200_session_bound_reauth_proofs.sql`
 * — an UNAPPLIED migration. In production that raw INSERT gets 42P01 inside a
 * `$transaction`, the transaction aborts, and the error escapes
 * `consumeFreshReauthProof`, so NO sensitive operation gated on establishing a
 * fresh proof can complete and every `RecentReauthGuard` route 500s instead of
 * answering a clean 401.
 *
 * `public.user_sessions` IS applied, is already the server-side store for the
 * per-session MFA proof (`mfa-session-proof.helper.ts`, same `device_info`
 * document), and carries exactly the binding the proof needs: one row per
 * (user_id, session_token) with tenant_id and a revocation state. Storing the
 * re-auth stamp beside the MFA stamp keeps every security property of the
 * pending design — bound to one tenant, one actor, one Supabase session, and
 * monotonic so a replayed password event is a no-op — using only columns the
 * live database has.
 *
 * The write is ONE statement so the monotonic guard is atomic: a concurrent
 * replay of the same `authenticated_at` cannot also claim it. Merging with `||`
 * preserves every other key in `device_info`, so the MFA proof is never
 * clobbered.
 */

export const SESSION_REAUTH_AT_KEY = 'reauth_authenticated_at';
export const SESSION_REAUTH_METHOD_KEY = 'reauth_method';

export interface SessionReauthBinding {
  tenantId: string;
  userId: string;
  sessionId: string;
}

export interface StoredSessionReauthProof {
  authenticated_at: Date;
  method: string;
}

function jsonObject(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** Decode a proof previously written into `user_sessions.device_info`. */
export function sessionReauthProof(
  deviceInfo: unknown,
): StoredSessionReauthProof | null {
  const document = jsonObject(deviceInfo);
  const raw = document[SESSION_REAUTH_AT_KEY];
  if (typeof raw !== 'string') return null;
  const time = Date.parse(raw);
  if (!Number.isFinite(time)) return null;
  const method = document[SESSION_REAUTH_METHOD_KEY];
  return {
    authenticated_at: new Date(time),
    method: typeof method === 'string' ? method : 'password',
  };
}

/**
 * Claim `authenticated_at` for exactly this tenant/actor/session.
 *
 * Returns 1 when the proof was newly claimed and 0 otherwise — a replay of an
 * already-consumed stamp, a revoked/ended session, or no such session row.
 * Same contract as the pending `session_reauth_proofs` upsert, so
 * `consumeFreshReauthProof`'s `updated !== 1` rejection is unchanged.
 */
export async function recordSessionReauthOnUserSession(
  prisma: PrismaService,
  binding: SessionReauthBinding,
  authenticatedAt: Date,
): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const claimed = await tx.$executeRaw`
      UPDATE public.user_sessions AS s
      SET device_info = COALESCE(s.device_info, '{}'::jsonb) || jsonb_build_object(
            'reauth_authenticated_at', to_jsonb(${authenticatedAt}::timestamptz),
            'reauth_method', 'password'::text)
      WHERE s.id = (
        SELECT c.id FROM public.user_sessions c
        WHERE c.user_id = ${binding.userId}::uuid
          AND c.tenant_id = ${binding.tenantId}::uuid
          AND c.session_token = ${binding.sessionId}
          AND c.is_active = true
          AND c.ended_at IS NULL
          AND COALESCE(
                (c.device_info->>'reauth_authenticated_at')::timestamptz,
                '-infinity'::timestamptz
              ) < ${authenticatedAt}::timestamptz
        ORDER BY c.started_at DESC NULLS LAST
        LIMIT 1
      )
    `;
    if (claimed !== 1) return claimed;

    // Account-level timestamp for display/legacy clients only — never an
    // authorization source. Mirrors the primary path.
    await tx.$executeRaw`
      UPDATE user_identity
      SET last_reauth_at = GREATEST(
        COALESCE(last_reauth_at, ${authenticatedAt}), ${authenticatedAt}
      ), updated_at = NOW()
      WHERE user_id = ${binding.userId} AND tenant_id = ${binding.tenantId}::uuid
    `;
    return claimed;
  });
}

/** Read back a proof bound to this exact tenant, actor and live session. */
export async function findSessionReauthOnUserSession(
  prisma: Pick<PrismaService, 'user_sessions'>,
  binding: SessionReauthBinding,
): Promise<StoredSessionReauthProof | null> {
  const session = await prisma.user_sessions.findFirst({
    where: {
      user_id: binding.userId,
      tenant_id: binding.tenantId,
      session_token: binding.sessionId,
      is_active: true,
      ended_at: null,
    },
    select: { device_info: true },
  });
  return sessionReauthProof(session?.device_info);
}
