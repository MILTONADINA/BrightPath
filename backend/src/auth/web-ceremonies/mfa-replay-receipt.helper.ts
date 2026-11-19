import { createHmac } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { BffKeyVersion } from '../bff-session-crypto.helper';
import { mfaVerificationFailed } from './ceremony-errors.helper';

/** Replay receipts, not a factor verifier. Never persist a code or an unkeyed small-domain hash.
 * GoTrue accepts adjacent 30-second steps; retain receipts for its full 90-second window.
 * Write every retained key version so overlap deployments cannot replay across key rotation.
 */
export async function consumeMfaCode(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  keys: readonly BffKeyVersion[],
  userId: string,
  factorId: string,
  code: string,
): Promise<void> {
  if (!keys.length || !/^[0-9]{6}$/.test(code)) throw mfaVerificationFailed();
  await tx.$queryRaw(Prisma.sql`DELETE FROM public.auth_mfa_code_receipts
    WHERE subject_user_id = ${userId}::uuid AND factor_id = ${factorId}
      AND expires_at <= clock_timestamp()`);
  for (const key of keys) {
    const digest = createHmac('sha256', key.handleKey)
      .update(
        JSON.stringify(['brightpath-mfa-replay-v1', userId, factorId, code]),
      )
      .digest('hex');
    const rows = await tx.$queryRaw<Array<{ digest: string }>>(Prisma.sql`
      INSERT INTO public.auth_mfa_code_receipts(subject_user_id, factor_id, key_id, digest)
      VALUES (${userId}::uuid, ${factorId}, ${key.id}, ${digest})
      ON CONFLICT DO NOTHING RETURNING digest`);
    if (rows.length !== 1) throw mfaVerificationFailed();
  }
}
