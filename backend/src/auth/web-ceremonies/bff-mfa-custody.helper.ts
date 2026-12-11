import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  BffSessionCrypto,
  type BffProviderCredentials,
  type BffKeyVersion,
} from '../bff-session-crypto.helper';
import type { CeremonyContext } from './ceremony-context.helper';
import { consumeMfaCode } from './mfa-replay-receipt.helper';
import { recordMfaHandleRotation } from './mfa-handle-rotation.helper';
import {
  mfaVerificationFailed,
  ceremonyUnavailable,
} from './ceremony-errors.helper';

type Row = { principal_epoch: number; credential_envelope: string };
export interface MfaCustody {
  epoch: number;
  credentials: BffProviderCredentials;
  envelope: string;
}

/** No credentials escape the backend. Principal lock precedes session lock, as in BFF RPCs. */
export class BffMfaCustody {
  constructor(
    private readonly db: Pick<PrismaService, '$queryRaw' | '$transaction'>,
    private readonly crypto: BffSessionCrypto,
    private readonly receiptKeys: readonly BffKeyVersion[],
  ) {}

  async capture(ctx: CeremonyContext): Promise<MfaCustody> {
    try {
      const rows = await this.db.$queryRaw<Row[]>(Prisma.sql`
      SELECT s.principal_epoch, s.credential_envelope FROM public.bff_sessions s
      JOIN public.bff_session_principals p ON p.user_id = s.user_id AND p.epoch = s.principal_epoch
      WHERE s.id = ${ctx.sessionId}::uuid AND s.user_id = ${ctx.userId}::uuid
        AND s.handle_hash = ${ctx.handleDigest} AND s.generation = ${ctx.generation}
        AND s.tenant_id IS NOT DISTINCT FROM ${ctx.tenantId}::uuid
        AND s.state = 'ACTIVE' AND s.terminal_at IS NULL
        AND s.idle_expires_at > clock_timestamp() AND s.absolute_expires_at > clock_timestamp()`);
      const row = rows[0];
      if (!row || !Number.isSafeInteger(row.principal_epoch))
        throw mfaVerificationFailed();
      return {
        epoch: row.principal_epoch,
        envelope: row.credential_envelope,
        credentials: this.crypto.decrypt(
          row.credential_envelope,
          this.binding(ctx),
        ),
      };
    } catch {
      throw ceremonyUnavailable();
    }
  }

  private binding(ctx: CeremonyContext) {
    return {
      sessionId: ctx.sessionId,
      userId: ctx.userId,
      tenantId: ctx.tenantId,
      scope:
        ctx.tenantId === null ? ('identity' as const) : ('tenant' as const),
      generation: ctx.generation,
    };
  }

  /** Fence against the PRE-verification epoch and credentials, never adopt a newer epoch. */
  async grant(
    ctx: CeremonyContext,
    before: MfaCustody,
    providerSessionId: string,
    factorId: string,
    credentials: BffProviderCredentials,
    code: string,
    consumeProof?: (tx: Prisma.TransactionClient) => Promise<boolean>,
  ): Promise<void> {
    const generation = ctx.generation + 1;
    const envelope = this.crypto.encrypt(credentials, {
      ...this.binding(ctx),
      generation,
    });
    const { handle, digest } = this.crypto.createHandle();
    const expiresAt = await this.db.$transaction(async (tx) => {
      const principal = await tx.$queryRaw<Array<{ epoch: number }>>(Prisma.sql`
        SELECT epoch FROM public.bff_session_principals WHERE user_id = ${ctx.userId}::uuid FOR UPDATE`);
      if (principal[0]?.epoch !== before.epoch) throw mfaVerificationFailed();
      const current = await tx.$queryRaw<
        Array<{ id: string; absolute_expires_at: Date }>
      >(Prisma.sql`
        SELECT id, absolute_expires_at FROM public.bff_sessions WHERE id = ${ctx.sessionId}::uuid
          AND user_id = ${ctx.userId}::uuid AND principal_epoch = ${before.epoch}
          AND generation = ${ctx.generation} AND handle_hash = ${ctx.handleDigest}
          AND credential_envelope = ${before.envelope}
          AND tenant_id IS NOT DISTINCT FROM ${ctx.tenantId}::uuid
          AND state = 'ACTIVE' AND terminal_at IS NULL
          AND idle_expires_at > clock_timestamp() AND absolute_expires_at > clock_timestamp() FOR UPDATE`);
      if (
        current.length !== 1 ||
        !(current[0].absolute_expires_at instanceof Date)
      )
        throw mfaVerificationFailed();
      await consumeMfaCode(tx, this.receiptKeys, ctx.userId, factorId, code);
      if (consumeProof && !(await consumeProof(tx)))
        throw mfaVerificationFailed();
      // Only a fresh provider verification reaches here; an expired proof can be renewed.
      await tx.$queryRaw(Prisma.sql`UPDATE public.auth_mfa_elevations SET revoked_at = clock_timestamp()
        WHERE subject_user_id = ${ctx.userId}::uuid AND provider_session_id = ${providerSessionId}
          AND revoked_at IS NULL`);
      await tx.$queryRaw(Prisma.sql`INSERT INTO public.auth_mfa_elevations
        (subject_user_id, provider_session_id, factor_id, principal_epoch, bff_session_id, bff_generation)
        VALUES (${ctx.userId}::uuid, ${providerSessionId}, ${factorId}, ${before.epoch},
          ${ctx.sessionId}::uuid, ${generation})`);
      // A stronger proof fences the old handle AND every old-generation proof.
      await tx.$queryRaw(Prisma.sql`UPDATE public.bff_sessions SET credential_envelope = ${envelope}, handle_hash = ${digest}, generation = ${generation}
        WHERE id = ${ctx.sessionId}::uuid AND user_id = ${ctx.userId}::uuid`);
      await tx.$queryRaw(Prisma.sql`INSERT INTO public.bff_session_handle_history (handle_hash, session_id)
        VALUES (${digest}, ${ctx.sessionId}::uuid)`);
      await tx.$queryRaw(Prisma.sql`INSERT INTO public.auth_ceremony_events
        (ceremony_id, subject_user_id, kind) VALUES (NULL, ${ctx.userId}::uuid, 'mfa.verified.bff')`);
      return current[0].absolute_expires_at;
    });
    recordMfaHandleRotation(ctx, { handle, expiresAt, generation });
  }
}
