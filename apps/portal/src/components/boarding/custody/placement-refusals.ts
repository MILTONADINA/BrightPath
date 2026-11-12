/**
 * Placement refusal codes -> user copy (US-06.2, FR-002). Discriminated by the
 * error-envelope code, never by HTTP status: NOT_ELIGIBLE is a 400 and
 * BED_TAKEN a 409 today, and either could move without changing meaning.
 */
import { codeIs } from './custody-request';
import { msg } from './custody-messages';

export type PlacementRefusal =
  | { kind: 'conflict'; message: string }
  | { kind: 'inline'; message: string; code: string | null };

export function placementRefusal(code: string | null): PlacementRefusal {
  if (codeIs(code, 'BED_TAKEN')) return { kind: 'conflict', message: msg('placement.bedTaken') };
  if (codeIs(code, 'CAPACITY_EXCEEDED')) {
    return { kind: 'conflict', message: msg('placement.capacityExceeded') };
  }
  if (codeIs(code, 'NOT_ELIGIBLE')) {
    return { kind: 'inline', message: msg('placement.notEligible'), code };
  }
  if (codeIs(code, 'PLACEMENT_POLICY_NOT_CONFIGURED')) {
    return { kind: 'inline', message: msg('placement.policyMissing'), code };
  }
  if (codeIs(code, 'SAFEGUARDING_REVIEW_REQUIRED')) {
    return { kind: 'inline', message: msg('placement.reviewRequired'), code };
  }
  if (codeIs(code, 'BED_INVALID')) return { kind: 'inline', message: msg('placement.bedInvalid'), code };
  if (codeIs(code, 'INTENT_CONFLICT')) {
    return { kind: 'inline', message: msg('placement.intentConflict'), code };
  }
  return { kind: 'inline', message: msg('state.refused'), code };
}
