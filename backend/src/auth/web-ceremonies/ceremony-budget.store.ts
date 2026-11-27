import type { PrismaService } from '../../prisma/prisma.service';
import { CEREMONY_LIMITS, type BudgetPurpose } from './ceremony-catalogue';
import {
  ceremonyUnavailable,
  mfaBudgetExhausted,
} from './ceremony-errors.helper';

type Db = Pick<PrismaService, 'bff_ceremony_failures'>;

/**
 * Feature 42 verification budget (AUTH-CEREMONY-LIFETIMES): at most 3 failed
 * verifications per 900 s per principal and purpose; then 429 until the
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
  constructor(private readonly db: Db) {}

  /** Returns the reservation id or throws the generic 429. */
  async reserve(
    userId: string,
    purpose: BudgetPurpose,
    nowMs: number,
  ): Promise<string> {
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
          occurred_at: { gt: new Date(nowMs - CEREMONY_LIMITS.verifyWindowMs) },
        },
      });
    } catch {
      // Budget-store failure is never "no limit" (O-05-3 point 4).
      throw ceremonyUnavailable();
    }
    if (count > CEREMONY_LIMITS.verifyLimit) {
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
