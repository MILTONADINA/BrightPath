import { Injectable } from '@nestjs/common';

export type FinanceObligationPayerRefusal =
  | 'duplicate_payer_linkage'
  | 'no_payer_linkage';

export interface FinanceObligationPayerDecision {
  payerRef: string | null;
  refusal: FinanceObligationPayerRefusal | null;
}

/**
 * Source of payer linkages for a cohort. OWNER-FINANCE-001 (release 1) binds
 * an obligation to the learner and records the payer as text on the
 * settlement, and Feature 21 (payer relationships) is not delivered, so this
 * source returns `null`: "learner-bound, no payer linkage is read". A future
 * source returns each learner's linkage refs; then none or more than one is a
 * visible per-item refusal and the first relationship is never chosen
 * (BP-BLUEPRINT-0253-R01-AC-001).
 */
@Injectable()
export class FinanceObligationPayerSource {
  linkagesFor(
    _tenantId: string,
    _organizationId: string,
    _studentIds: readonly string[],
  ): Promise<ReadonlyMap<string, readonly string[]> | null> {
    return Promise.resolve(null);
  }
}

/** Decide one learner's payer from the source result; never substitutes a default. */
export function decidePayer(
  linkages: ReadonlyMap<string, readonly string[]> | null,
  studentId: string,
): FinanceObligationPayerDecision {
  if (linkages === null) return { payerRef: null, refusal: null };
  const refs = [...new Set(linkages.get(studentId) ?? [])];
  if (refs.length === 0) return { payerRef: null, refusal: 'no_payer_linkage' };
  if (refs.length > 1) {
    return { payerRef: null, refusal: 'duplicate_payer_linkage' };
  }
  return { payerRef: refs[0], refusal: null };
}
