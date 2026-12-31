import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { ceremonyUnavailable } from './ceremony-errors.helper';

type Db = Pick<PrismaService, '$transaction' | 'mfa_factor_bindings'>;
type Tx = Prisma.TransactionClient;

export type FactorStatus = 'PENDING' | 'ACTIVE' | 'REPLACED' | 'ABANDONED';

export interface FactorBindingRow {
  readonly id: string;
  readonly userId: string;
  readonly providerFactorId: string;
  readonly status: FactorStatus;
  readonly factorVersion: number;
  readonly enrolmentSessionId: string | null;
  readonly enrolmentGeneration: number | null;
  readonly enrolmentHandleDigest: string | null;
  readonly enrolmentTenantId: string | null;
  readonly replacesBindingId: string | null;
  readonly lastVerifiedStep: number | null;
  readonly pendingExpiresAt: Date | null;
}

type Raw = {
  id: string;
  user_id: string;
  provider_factor_id: string;
  status: string;
  factor_version: number;
  enrolment_session_id: string | null;
  enrolment_generation: number | null;
  enrolment_handle_digest: string | null;
  enrolment_tenant_id: string | null;
  replaces_binding_id: string | null;
  last_verified_step: bigint | null;
  pending_expires_at: Date | null;
};

const map = (r: Raw): FactorBindingRow => ({
  id: r.id,
  userId: r.user_id,
  providerFactorId: r.provider_factor_id,
  status: r.status as FactorStatus,
  factorVersion: r.factor_version,
  enrolmentSessionId: r.enrolment_session_id,
  enrolmentGeneration: r.enrolment_generation,
  enrolmentHandleDigest: r.enrolment_handle_digest,
  enrolmentTenantId: r.enrolment_tenant_id,
  replacesBindingId: r.replaces_binding_id,
  lastVerifiedStep:
    r.last_verified_step === null ? null : Number(r.last_verified_step),
  pendingExpiresAt: r.pending_expires_at,
});

/**
 * Feature 42 `mfa_factor_bindings` (spec Data Model: binding of a provider
 * TOTP factor to the exact principal and the session that enrolled it). The
 * TOTP secret stays with the provider; only the provider factor id is kept.
 * Identity-scoped (closed class IDENTITY_CREDENTIAL): every query carries the
 * server-derived user_id; enrolment_tenant_id records the session scope used
 * for the swap check, it is not a business scope.
 */
export class MfaBindingStore {
  constructor(private readonly db: Db) {}

  private async run<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch {
      throw ceremonyUnavailable();
    }
  }

  active(
    userId: string,
    db: Pick<Tx, 'mfa_factor_bindings'> = this.db,
  ): Promise<FactorBindingRow[]> {
    return this.run(async () =>
      (
        await db.mfa_factor_bindings.findMany({
          where: { user_id: userId, status: 'ACTIVE' },
          orderBy: { activated_at: 'asc' },
          take: 2,
        })
      ).map(map),
    );
  }

  find(userId: string, id: string): Promise<FactorBindingRow | null> {
    return this.run(async () => {
      const row = await this.db.mfa_factor_bindings.findFirst({
        where: { id, user_id: userId },
      });
      return row ? map(row) : null;
    });
  }

  /** Null when the intent was already used (a replay cannot re-show a secret). */
  createPending(input: {
    userId: string;
    providerFactorId: string;
    sessionId: string;
    generation: number;
    handleDigest: string;
    tenantId: string | null;
    replacesBindingId: string | null;
    intentId: string;
    pendingExpiresAt: Date;
  }): Promise<string | null> {
    return this.run(async () => {
      const used = await this.db.mfa_factor_bindings.findFirst({
        where: { user_id: input.userId, enrol_intent_id: input.intentId },
        select: { id: true },
      });
      if (used) {
        await this.abandon(input.userId, used.id);
        return null;
      }
      const row = await this.db.mfa_factor_bindings.create({
        data: {
          user_id: input.userId,
          provider_factor_id: input.providerFactorId,
          status: 'PENDING',
          enrolment_session_id: input.sessionId,
          enrolment_generation: input.generation,
          enrolment_handle_digest: input.handleDigest,
          enrolment_tenant_id: input.tenantId,
          replaces_binding_id: input.replacesBindingId,
          enrol_intent_id: input.intentId,
          pending_expires_at: input.pendingExpiresAt,
        },
        select: { id: true },
      });
      return row.id;
    });
  }

  abandon(userId: string, id: string): Promise<void> {
    return this.run(async () => {
      await this.db.mfa_factor_bindings.updateMany({
        where: { id, user_id: userId, status: 'PENDING' },
        data: { status: 'ABANDONED', ended_at: new Date() },
      });
    });
  }

  /**
   * For a replacement the replaced factor ACTIVE -> REPLACED, then PENDING ->
   * ACTIVE at time step `step`, in one transaction. False when either CAS loses
   * (the transaction rolls back, nothing changes).
   */
  activate(
    binding: FactorBindingRow,
    step: number,
    nowMs: number,
    transaction?: Tx,
  ): Promise<boolean> {
    const now = new Date(nowMs);
    const activate = async (tx: Tx) => {
      // Retire the replaced factor first so the two-active ceiling holds.
      if (binding.replacesBindingId !== null) {
        const replaced = await tx.mfa_factor_bindings.updateMany({
          where: {
            id: binding.replacesBindingId,
            user_id: binding.userId,
            status: 'ACTIVE',
          },
          data: { status: 'REPLACED', ended_at: now },
        });
        if (replaced.count !== 1) throw new Error('replaced factor changed');
      }
      const won = await tx.mfa_factor_bindings.updateMany({
        where: {
          id: binding.id,
          user_id: binding.userId,
          status: 'PENDING',
          pending_expires_at: { gt: now },
        },
        data: {
          status: 'ACTIVE',
          activated_at: now,
          last_verified_step: BigInt(step),
        },
      });
      // Losing the CAS rolls the replacement back with the transaction.
      if (won.count !== 1) throw new Error('pending factor changed');
      return true;
    };
    return this.run(() =>
      transaction ? activate(transaction) : this.db.$transaction(activate),
    ).catch(() => false);
  }

  /** Single-use TOTP per time step: a step at or below the last one loses. */
  recordStep(
    binding: FactorBindingRow,
    step: number,
    transaction?: Tx,
  ): Promise<boolean> {
    return this.run(async () => {
      const result = await (
        transaction ?? this.db
      ).mfa_factor_bindings.updateMany({
        where: {
          id: binding.id,
          user_id: binding.userId,
          status: 'ACTIVE',
          OR: [
            { last_verified_step: null },
            { last_verified_step: { lt: BigInt(step) } },
          ],
        },
        data: { last_verified_step: BigInt(step) },
      });
      return result.count === 1;
    });
  }
}
