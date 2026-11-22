/**
 * The CLOSED finance admission allow-list of the local staging boot policy
 * (ADR-007 section 2a, INV-AUTHZ-045): FIRST_SCHOOL_PORTAL_V1 **list A** rows
 * that also carry a per-row applicability register.
 *
 * The set is derived, never transcribed and never caller-chosen: a row
 * qualifies only when the approved list A operation set names it AND one of
 * the two finance registers owns its 13-cell row —
 *   - feature 19,
 *     `finance-collection/applicability/finance-collection-applicability.register.ts`;
 *   - feature 18,
 *     `finance-adjustments/applicability/finance-adjustments-applicability.register.ts`
 *     (E11 gave the three feature-18 rows that register).
 *
 * A list-A row with no register row, and a registered row outside list A, both
 * admit nothing. Adding a row therefore requires the owner's list A decision
 * *and* a register row; a signed staging manifest naming anything else is
 * dropped by the loader before it reaches a guard.
 */
import { LIST_A_OPERATION_IDS } from '../auth/role-grants/first-school-role.catalogue';
import { FINANCE_ADJUSTMENTS_APPLICABILITY } from '../finance-adjustments/applicability/finance-adjustments-applicability.register';
import { FINANCE_COLLECTION_APPLICABILITY } from '../finance-collection/applicability/finance-collection-applicability.register';

/** Every requirement id a finance applicability register owns. */
const REGISTERED_REQUIREMENT_IDS: ReadonlySet<string> = new Set([
  ...Object.keys(FINANCE_COLLECTION_APPLICABILITY),
  ...Object.keys(FINANCE_ADJUSTMENTS_APPLICABILITY),
]);

/** The staging boot policy's admissible finance rows, in list-A order. */
export const FINANCE_RELEASE_REQUIREMENT_IDS: readonly string[] = Object.freeze(
  LIST_A_OPERATION_IDS.filter((id) => REGISTERED_REQUIREMENT_IDS.has(id)),
);
