import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';

/**
 * feature-16 employment exit transitions that this build admits. Dismissal and
 * redundancy are deliberately absent: a committed employment decision
 * (employment-decision.service.ts, FR-006) is recorded separately and never ends
 * employment itself, and no approved path links a decision to an effective exit
 * yet, so no request can name them (FR-007, FR-012). Transfer is not an exit: it
 * is modelled only as its own employment_transfers record
 * (employment-transfer.service.ts, FR-018), never as a transition type here.
 */
export const EMPLOYMENT_TRANSITION_TYPES = [
  'resignation',
  'contract_end',
  'retirement',
  'death_closure',
] as const;
export type EmploymentTransitionType =
  (typeof EMPLOYMENT_TRANSITION_TYPES)[number];

/**
 * Policy kinds a school may publish (FR-022). `redundancy_selection` is the lawful
 * selection and consultation policy; it is not a transition type and never ends
 * employment by itself (FR-012). `employment_decision` is the human decision
 * process policy (waiver step, required reviews) that gates a high-impact
 * decision (FR-006); it is not a transition type either. `transfer` is the
 * transfer policy both the source and the destination school must publish before
 * an employment_transfers record may be written (FR-018); it is not an exit.
 */
export const EMPLOYMENT_POLICY_KINDS = [
  ...EMPLOYMENT_TRANSITION_TYPES,
  'redundancy_selection',
  'employment_decision',
  'transfer',
] as const;
export type EmploymentPolicyKind = (typeof EMPLOYMENT_POLICY_KINDS)[number];

/** Each transition needs the policy of its own kind (FR-022). */
export function policyKindFor(
  type: EmploymentTransitionType,
): EmploymentPolicyKind {
  return type;
}

export interface EmploymentTransitionGateInput {
  transitionType: EmploymentTransitionType;
  effectiveDate: string;
  verifiedIntent: boolean;
  recordedBy: string;
  verifiedBy: string | null;
  staff: { contract_end_date: Date | null };
  /** Current terms of the active employment; null when none exists (FR-004). */
  boundTerms?: { effectiveTo: Date | null } | null;
  policy: { id: string; rules: Prisma.JsonValue } | null;
}

function refuse(code: string, message: string): never {
  throw new UnprocessableEntityException({ code, message });
}

/**
 * Fail-closed gates. A missing policy, an unverified intent, an unverified death
 * report or a contract date mismatch refuses the transition before any write.
 * No notice period, age or clock value is ever computed or guessed.
 */
export function assertEmploymentTransitionAllowed(
  input: EmploymentTransitionGateInput,
): void {
  if (!input.policy) {
    refuse(
      'EMPLOYMENT_POLICY_NOT_CONFIGURED',
      `No ${policyKindFor(input.transitionType)} policy version is configured for this school and jurisdiction`,
    );
  }

  switch (input.transitionType) {
    case 'resignation':
    case 'retirement':
      if (!input.verifiedIntent) {
        refuse(
          'EMPLOYMENT_INTENT_NOT_VERIFIED',
          'A verified employee intent is required; a message or absence is not a resignation or retirement',
        );
      }
      return;
    case 'contract_end': {
      const contractEnd = input.staff.contract_end_date;
      if (!contractEnd) {
        refuse(
          'CONTRACT_TERMS_MISSING',
          'The bound contract end date is missing; a clock or missing document cannot end a contract',
        );
      }
      if (toIsoDate(contractEnd) !== input.effectiveDate) {
        refuse(
          'CONTRACT_END_DATE_MISMATCH',
          'The effective date must equal the bound contract end date',
        );
      }
      // FR-004: a renewal (a later or open-ended current version) is not ended.
      const terms = input.boundTerms;
      if (
        terms &&
        (!terms.effectiveTo ||
          toIsoDate(terms.effectiveTo) !== input.effectiveDate)
      ) {
        refuse(
          'CONTRACT_RENEWED_OR_TERMS_DIFFER',
          'The current employment terms do not end on this date; a renewal or later version cannot be ended as a contract end',
        );
      }
      return;
    }
    case 'death_closure':
      if (!input.verifiedBy || input.verifiedBy === input.recordedBy) {
        refuse(
          'DEATH_CLOSURE_UNVERIFIED',
          'A death closure needs verification by a different authorized person',
        );
      }
      return;
    default:
      // Fail closed (FR-007): any exit kind this build does not admit, including
      // dismissal, is refused even if every other gate is satisfied.
      refuse(
        'EMPLOYMENT_TRANSITION_NOT_ADMITTED',
        'This exit type has no approved process in this build and cannot take effect',
      );
  }
}

/**
 * Only the dated HR columns that match the exit type are written. Salary, bank
 * and every other compensation field are never touched (FR-019, no implicit
 * wage hold). Death closure writes no HR column: estate and payroll stay
 * separately authorized (FR-005).
 */
export function staffExitDataFor(
  type: EmploymentTransitionType,
  effectiveDate: Date,
): Prisma.staffUpdateManyMutationInput {
  switch (type) {
    case 'resignation':
      return { resignation_date: effectiveDate };
    case 'contract_end':
      return {
        termination_date: effectiveDate,
        termination_reason: 'contract_end',
      };
    case 'retirement':
      return {
        termination_date: effectiveDate,
        termination_reason: 'retirement',
      };
    case 'death_closure':
      return {};
  }
}

export function toIsoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/** A replayed intent returns the stored fact; reuse for a different exit is refused. */
export function replayTransitionOrConflict<
  T extends { staff_id: string; transition_type: string; effective_date: Date },
>(
  existing: T,
  staffId: string,
  request: { transition_type: string; effective_date: string },
): T {
  const sameFact =
    existing.staff_id === staffId &&
    existing.transition_type === request.transition_type &&
    toIsoDate(existing.effective_date) === request.effective_date;
  if (!sameFact) {
    throw new ConflictException(
      'This intent id was already used for a different employment transition',
    );
  }
  return existing;
}
