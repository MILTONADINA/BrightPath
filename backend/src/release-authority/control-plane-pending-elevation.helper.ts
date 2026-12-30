/** Durable pending ceremony state. Never stores passwords, TOTP codes or credentials. */
import type { Prisma } from '@prisma/client';
import type { CeremonyContext } from '../auth/web-ceremonies/ceremony-context.helper';
import type { ReleaseControlBinding } from '../auth/web-credentials/session-elevation.policy';
import {
  prerequisiteBinding,
  type PrerequisiteBinding,
} from './control-plane-prerequisite-binding.helper';

type Db = Pick<Prisma.TransactionClient, '$queryRaw' | '$executeRaw'>;
export interface PendingElevation extends PrerequisiteBinding {
  factorRef: string;
}

export async function pendingElevation(
  db: Db,
  ctx: CeremonyContext,
  completed = false,
): Promise<PendingElevation | null> {
  if (ctx.tenantId !== null) return null;
  const rows = await db.$queryRaw<
    Array<{
      operation: string;
      purpose: string;
      idempotency_key: string;
      evidence_digest: string;
      factor_ref: string;
    }>
  >`SELECT operation, purpose, idempotency_key, evidence_digest, factor_ref
    FROM public.control_plane_pending_elevations
    WHERE session_id = ${ctx.sessionId}::uuid AND user_id = ${ctx.userId}::uuid
      AND ((${completed} AND completed_at IS NOT NULL) OR
        (NOT ${completed} AND expires_at > clock_timestamp() AND completed_at IS NULL))`;
  if (rows.length !== 1) return null;
  const row = rows[0];
  const binding = prerequisiteBinding({
    ...row,
    bound_operation: row.operation,
  });
  return binding ? { ...binding, factorRef: row.factor_ref } : null;
}

export async function beginPendingElevation(
  db: Db,
  ctx: CeremonyContext,
  binding: PrerequisiteBinding,
  factorRef: string,
): Promise<void> {
  await db.$executeRaw`INSERT INTO public.control_plane_pending_elevations
    (session_id, user_id, operation, purpose, idempotency_key, evidence_digest, factor_ref, expires_at)
    VALUES (${ctx.sessionId}::uuid, ${ctx.userId}::uuid, ${binding.operation}, ${binding.purpose},
      ${binding.idempotencyKey}, ${binding.evidenceDigest}, ${factorRef}::uuid, clock_timestamp() + interval '5 minutes')
    ON CONFLICT (session_id) DO UPDATE SET
      user_id = EXCLUDED.user_id, operation = EXCLUDED.operation, purpose = EXCLUDED.purpose,
      idempotency_key = EXCLUDED.idempotency_key, evidence_digest = EXCLUDED.evidence_digest,
      factor_ref = EXCLUDED.factor_ref, expires_at = EXCLUDED.expires_at, completed_at = NULL`;
}

/** Completion shares the production provider's custody/elevation transaction. */
export async function completePendingElevation(
  db: Db,
  ctx: CeremonyContext,
  binding: ReleaseControlBinding | null,
): Promise<void> {
  if (!binding) return;
  await db.$executeRaw`UPDATE public.control_plane_pending_elevations SET completed_at = clock_timestamp()
    WHERE session_id = ${ctx.sessionId}::uuid AND user_id = ${ctx.userId}::uuid
      AND idempotency_key = ${binding.idempotencyKey} AND evidence_digest = ${binding.evidenceDigest}
      AND completed_at IS NULL AND expires_at > clock_timestamp()`;
}
