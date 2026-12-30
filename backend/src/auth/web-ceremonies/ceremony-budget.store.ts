import type { BudgetPurpose } from './ceremony-catalogue';
import {
  ceremonyUnavailable,
  mfaBudgetExhausted,
} from './ceremony-errors.helper';
import type { WebCeremonyLimits } from './ceremony-limits.config';

type FailureRow = {
  user_id: string;
  purpose: BudgetPurpose;
  status: 'RESERVED';
  occurred_at: Date;
};

/**
 * The four `bff_ceremony_failures` calls the store makes. Prisma's delegate
 * satisfies it structurally; a test can supply an in-memory table without a
 * cast (SEC-018 drives the legacy TOTP verifier through this store).
 */
export interface CeremonyFailureRows {
  create(args: {
    data: FailureRow;
    select: { id: true };
  }): Promise<{ id: string }>;
  count(args: {
    where: {
      user_id: string;
      purpose: BudgetPurpose;
      occurred_at: { gt: Date };
    };
  }): Promise<number>;
  deleteMany(args: {
    where: { id: string; status: 'RESERVED' };
  }): Promise<unknown>;
  updateMany(args: {
    where: { id: string };
    data: { status: 'FAILED' };
  }): Promise<unknown>;
}

type Db = { bff_ceremony_failures: CeremonyFailureRows };

/**
 * Feature 42 verification budget (AUTH-CEREMONY-LIFETIMES): at most the
 * configured number of failed verifications per configured window per
 * principal and purpose (feature 05 FR-013: configuration, never a code
 * default; unconfigured refuses before any row); then 429 until the
 * window ends. No account lockout and no weaker fallback (API Requirements,
 * /auth/web/elevate and /auth/mfa/*).
 *
 * Race-safe by reservation: a verification first inserts a RESERVED row and
 * then counts every row of the window, its own included. Concurrent attempts
 * see each other, so the limit can be undershot, never exceeded. A success
 * deletes its reservation (success does not spend budget); a failure keeps it.
 * Rows are identity-scoped (closed class PRE_PRINCIPAL_IDENTITY_CEREMONY:
 * a factor belongs to the auth identity, not to a tenant).
 */
export class CeremonyBudgetStore {
  constructor(
    private readonly db: Db,
    private readonly limits: WebCeremonyLimits | null,
  ) {}

  /** Returns the reservation id or throws the generic 429. */
  async reserve(
    userId: string,
    purpose: BudgetPurpose,
    nowMs: number,
  ): Promise<string> {
    if (!this.limits) throw ceremonyUnavailable();
    const { verifyLimit, verifyWindowMs } = this.limits;
    let id: string;
    let count: number;
    try {
      const row = await this.db.bff_ceremony_failures.create({
        data: {
          user_id: userId,
          purpose,
          status: 'RESERVED',
          occurred_at: new Date(nowMs),
        },
        select: { id: true },
      });
      id = row.id;
      count = await this.db.bff_ceremony_failures.count({
        where: {
          user_id: userId,
          purpose,
          occurred_at: { gt: new Date(nowMs - verifyWindowMs) },
        },
      });
    } catch {
      // Budget-store failure is never "no limit" (O-05-3 point 4).
      throw ceremonyUnavailable();
    }
    if (count > verifyLimit) {
      await this.release(id);
      throw mfaBudgetExhausted();
    }
    return id;
  }

  /** Success: the reservation does not count against the budget. */
  async release(id: string): Promise<void> {
    await this.db.bff_ceremony_failures
      .deleteMany({ where: { id, status: 'RESERVED' } })
      .catch(() => undefined);
  }

  /** Failure: the reservation becomes a counted failure. */
  async fail(id: string): Promise<void> {
    await this.db.bff_ceremony_failures
      .updateMany({ where: { id }, data: { status: 'FAILED' } })
      .catch(() => undefined);
  }
}
