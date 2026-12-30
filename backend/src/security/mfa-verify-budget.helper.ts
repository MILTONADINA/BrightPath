import { PrismaService } from '../prisma/prisma.service';
import { CeremonyBudgetStore } from '../auth/web-ceremonies/ceremony-budget.store';
import type { BudgetPurpose } from '../auth/web-ceremonies/ceremony-catalogue';
import { loadWebCeremonyLimits } from '../auth/web-ceremonies/ceremony-limits.config';

/**
 * SEC-018: per-principal attempt budget for the legacy TOTP / backup-code
 * verifier (POST /security/mfa/:userId/verify and POST /security/2fa/verify).
 *
 * It is the existing feature 42 verification budget (CeremonyBudgetStore,
 * `bff_ceremony_failures`), with the owner-approved limits
 * BFF_VERIFICATION_LIMIT per BFF_VERIFICATION_WINDOW_SECONDS (FR-013,
 * AUTH-CEREMONY-LIFETIMES: 3 failed verifications per 900 s per principal). It
 * is keyed on the principal whose factor is being checked, never on the
 * address or session, so rotating IPs or sessions buys no extra guesses.
 *
 * The purpose is the one the BFF TOTP challenge already spends (MFA_ENROLL),
 * so the legacy and BFF verifiers share ONE budget per principal instead of
 * each granting its own; it also needs no change to the table's purpose CHECK.
 * Unconfigured limits refuse every verification (503), never "no limit".
 */
export const MFA_VERIFY_BUDGET = Symbol('MFA_VERIFY_BUDGET');

export const TOTP_VERIFY_BUDGET_PURPOSE: BudgetPurpose = 'MFA_ENROLL';

export interface MfaVerifyBudget {
  /** Reservation id, or throws the typed 429 (AUTH_MFA_BUDGET_EXHAUSTED). */
  reserve(userId: string): Promise<string>;
  /** Success: the attempt does not spend budget. */
  release(reservation: string): Promise<void>;
  /** Failure: the attempt stays counted for the window. */
  fail(reservation: string): Promise<void>;
}

export function mfaVerifyBudget(
  store: Pick<CeremonyBudgetStore, 'reserve' | 'release' | 'fail'>,
  now: () => number = Date.now,
): MfaVerifyBudget {
  return {
    reserve: (userId) =>
      store.reserve(userId, TOTP_VERIFY_BUDGET_PURPOSE, now()),
    release: (reservation) => store.release(reservation),
    fail: (reservation) => store.fail(reservation),
  };
}

export const mfaVerifyBudgetProvider = {
  provide: MFA_VERIFY_BUDGET,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService): MfaVerifyBudget =>
    mfaVerifyBudget(
      new CeremonyBudgetStore(prisma, loadWebCeremonyLimits(process.env)),
    ),
};
