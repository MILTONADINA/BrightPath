import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * FR-007 / FR-008 / BP-BLUEPRINT-0507-001 fee-policy port for a registration commit.
 *
 * Fees, payments and refunds belong to the finance lane. A registration only
 * records whether an APPROVED fee policy conditionally requires an exact-money
 * obligation for a committed course; it never asserts or invents a paid status.
 *
 * No approved fee policy source exists yet (open question, feature 88). The bound
 * implementation is therefore unbound: it requires nothing, so a commit creates
 * NO obligation and reports the fee decision 'no_approved_fee_policy'. A real
 * policy adapter binds here once the finance lane approves one; tests bind a
 * policy double to prove the obligation path.
 */
export interface TertiaryFeePolicyRequest {
  tenantId: string;
  organizationId: string;
  studentId: string;
  academicYearId: string;
  semester: number;
  /** Every requested offering, sorted; committed ones are a subset. */
  offeringIds: readonly string[];
}

export interface TertiaryFeeRequirement {
  offeringId: string;
  /** Exact decimal amount as a string (never a float). */
  amount: string;
  /** ISO 4217 alphabetic code. */
  currency: string;
}

export type TertiaryFeePolicyBinding =
  | { bound: false }
  | {
      bound: true;
      policyKey: string;
      policyVersion: number;
      /** Offerings the approved policy requires an obligation for; others need none. */
      requirements: TertiaryFeeRequirement[];
    };

export abstract class TertiaryRegistrationFeePolicy {
  /** Runs inside the commit transaction so a DB-backed policy reads the same snapshot. */
  abstract resolve(
    tx: Prisma.TransactionClient,
    request: TertiaryFeePolicyRequest,
  ): Promise<TertiaryFeePolicyBinding>;
}

@Injectable()
export class UnboundTertiaryRegistrationFeePolicy extends TertiaryRegistrationFeePolicy {
  resolve(): Promise<TertiaryFeePolicyBinding> {
    return Promise.resolve({ bound: false });
  }
}

export type RegistrationFeeDecision =
  'no_approved_fee_policy' | 'not_required' | 'obligation_recorded';

export interface PlannedFeeObligation {
  offeringId: string;
  amount: string;
  currency: string;
}

export type RegistrationFeeRefusal =
  | 'fee_amount_invalid'
  | 'fee_currency_invalid'
  | 'fee_currency_mixed'
  | 'fee_requirement_unknown_offering'
  | 'fee_requirement_duplicate';

export type RegistrationFeePlan =
  | {
      ok: true;
      decision: RegistrationFeeDecision;
      policyKey: string | null;
      policyVersion: number | null;
      obligations: PlannedFeeObligation[];
    }
  | { ok: false; refusal: RegistrationFeeRefusal };

/** Up to 12 integer digits and 3 fraction digits (covers 0-, 2- and 3-decimal currencies). */
const AMOUNT_PATTERN = /^\d{1,12}(\.\d{1,3})?$/;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;

/**
 * Pure: turns the policy binding into the conditional obligations for the
 * committed courses only. An unbound policy yields no obligation. Amounts stay
 * exact Decimal strings; one aggregate never mixes currencies (money is never
 * summed across currencies), and a malformed binding refuses the whole commit
 * rather than guessing.
 */
export function planFeeObligations(
  binding: TertiaryFeePolicyBinding,
  requestedOfferingIds: readonly string[],
  committedOfferingIds: readonly string[],
): RegistrationFeePlan {
  if (!binding.bound) {
    return {
      ok: true,
      decision: 'no_approved_fee_policy',
      policyKey: null,
      policyVersion: null,
      obligations: [],
    };
  }
  const requested = new Set(requestedOfferingIds);
  const committed = new Set(committedOfferingIds);
  const seen = new Set<string>();
  const obligations: PlannedFeeObligation[] = [];
  for (const requirement of binding.requirements) {
    if (!requested.has(requirement.offeringId)) {
      return { ok: false, refusal: 'fee_requirement_unknown_offering' };
    }
    if (seen.has(requirement.offeringId)) {
      return { ok: false, refusal: 'fee_requirement_duplicate' };
    }
    seen.add(requirement.offeringId);
    if (!CURRENCY_PATTERN.test(requirement.currency)) {
      return { ok: false, refusal: 'fee_currency_invalid' };
    }
    if (!AMOUNT_PATTERN.test(requirement.amount)) {
      return { ok: false, refusal: 'fee_amount_invalid' };
    }
    const amount = new Prisma.Decimal(requirement.amount);
    if (amount.lte(0)) return { ok: false, refusal: 'fee_amount_invalid' };
    if (!committed.has(requirement.offeringId)) continue;
    obligations.push({
      offeringId: requirement.offeringId,
      amount: amount.toString(),
      currency: requirement.currency,
    });
  }
  if (new Set(obligations.map((o) => o.currency)).size > 1) {
    return { ok: false, refusal: 'fee_currency_mixed' };
  }
  obligations.sort((a, b) => a.offeringId.localeCompare(b.offeringId));
  return {
    ok: true,
    decision: obligations.length > 0 ? 'obligation_recorded' : 'not_required',
    policyKey: binding.policyKey,
    policyVersion: binding.policyVersion,
    obligations,
  };
}
