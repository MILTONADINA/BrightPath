/**
 * E9 (ADR-007 section 2a, INV-AUTHZ-045): the CLOSED set of feature-19
 * requirement rows a locally signed staging boot policy may admit, and the
 * row decision both feature-19 guards consume.
 *
 * The allow-list is derived, never transcribed: a row qualifies only when it is
 * a FIRST_SCHOOL_PORTAL_V1 list A operation AND carries a feature-19
 * applicability row. A staging manifest therefore cannot name a row the owner
 * has not placed in list A, and a row in list A with no register row (or the
 * reverse) still admits nothing. Callers can pass ids, never choose the set.
 *
 * The staging boot policy is the only source of these overrides: the loader
 * filters every signed entry through this list and returns nothing in a
 * release-restricted runtime, so production runs the frozen registers below
 * unchanged (a PENDING cell still refuses, O5/O6 remain owner decisions).
 */
import { LIST_A_OPERATION_IDS } from '../../auth/role-grants/first-school-role.catalogue';
import {
  FINANCE_COLLECTION_PENDING_CELLS,
  type GlobalAcceptanceCell,
} from '../finance-collection-activation.register';
import {
  FINANCE_COLLECTION_APPLICABILITY,
  GLOBAL_ACCEPTANCE_CRITERIA,
  financeCollectionApplicabilityDecision,
  type ApplicabilityDecision,
  type ApplicabilityValue,
} from './finance-collection-applicability.register';
import { immutableSet } from '../../identity/identity-requirement-gate';

/** FIRST_SCHOOL_PORTAL_V1 list A rows that also carry a feature-19 row. */
export const FINANCE_COLLECTION_RELEASE_REQUIREMENT_IDS: readonly string[] =
  Object.freeze(
    LIST_A_OPERATION_IDS.filter((id) =>
      Object.prototype.hasOwnProperty.call(
        FINANCE_COLLECTION_APPLICABILITY,
        id,
      ),
    ),
  );

export type FinanceCollectionReleaseCellOverrides = Readonly<
  Record<
    string,
    Readonly<Partial<Record<GlobalAcceptanceCell, ApplicabilityValue>>>
  >
>;

export interface FinanceCollectionReleaseAdmission {
  readonly admitted: ReadonlySet<string>;
  readonly cellOverrides: FinanceCollectionReleaseCellOverrides;
}

/** The frozen empty default: missing configuration admits nothing. */
export const EMPTY_FINANCE_RELEASE_ADMISSION: FinanceCollectionReleaseAdmission =
  Object.freeze({
    admitted: immutableSet<string>(),
    cellOverrides: Object.freeze({}),
  });

function criterionCell(criterion: string): GlobalAcceptanceCell {
  const cell = `BP_GLOBAL_AC_${criterion}`;
  if (!(GLOBAL_ACCEPTANCE_CRITERIA as readonly string[]).includes(cell))
    throw new Error();
  return cell as GlobalAcceptanceCell;
}

/**
 * Filters signed manifest entries through the closed allow-list. An id the
 * allow-list does not contain, and a cell row for a row the manifest does not
 * admit, are dropped: they never widen the admission or its overrides.
 */
export function buildFinanceReleaseAdmission(
  requested: readonly string[],
  cells: Readonly<Record<string, unknown>>,
): FinanceCollectionReleaseAdmission {
  const admitted = FINANCE_COLLECTION_RELEASE_REQUIREMENT_IDS.filter((id) =>
    requested.includes(id),
  );
  const overrides: Record<
    string,
    Readonly<Partial<Record<GlobalAcceptanceCell, ApplicabilityValue>>>
  > = {};
  for (const id of admitted) {
    const raw = cells[id];
    if (raw === undefined) continue;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
      throw new Error();
    const row: Partial<Record<GlobalAcceptanceCell, ApplicabilityValue>> = {};
    for (const [criterion, value] of Object.entries(
      raw as Record<string, unknown>,
    )) {
      if (value !== 'APPLIES' && value !== 'PENDING') throw new Error();
      row[criterionCell(criterion)] = value;
    }
    overrides[id] = Object.freeze(row);
  }
  return Object.freeze({
    admitted: immutableSet(admitted),
    cellOverrides: Object.freeze(overrides),
  });
}

/**
 * The row decision both feature-19 guards consume. The frozen registers decide
 * first, exactly as before, so a production (empty) admission is the unchanged
 * decision. Only then, and only for a row the signed staging manifest admits,
 * may signed cell overrides satisfy the remaining PENDING cells; the FR-030
 * activation register's own PENDING cells must be overridden APPLIES too, so a
 * signed override can never outrun the row's activation disposition, and a
 * signed PENDING still refuses.
 */
export function financeCollectionReleaseDecision(
  requirementId: string,
  release: FinanceCollectionReleaseAdmission = EMPTY_FINANCE_RELEASE_ADMISSION,
): ApplicabilityDecision {
  const base = financeCollectionApplicabilityDecision(requirementId);
  if (base.activatable) return base;
  if (
    base.refusal === 'UNKNOWN_ROW' ||
    base.refusal === 'INCOMPLETE_ROW' ||
    base.refusal === 'REGISTERS_DISAGREE' ||
    !release.admitted.has(requirementId)
  )
    return base;
  const entry = FINANCE_COLLECTION_APPLICABILITY[requirementId];
  if (!entry) return base;
  const overrides = release.cellOverrides[requirementId] ?? {};
  const pendingCells = GLOBAL_ACCEPTANCE_CRITERIA.filter(
    (criterion) =>
      (overrides[criterion] ?? entry.cells[criterion]) === 'PENDING',
  );
  const activationSatisfied = (
    FINANCE_COLLECTION_PENDING_CELLS[requirementId] ?? []
  ).every((criterion) => overrides[criterion] === 'APPLIES');
  if (pendingCells.length > 0)
    return { activatable: false, refusal: 'PENDING_CELL', pendingCells };
  if (!activationSatisfied)
    return {
      activatable: false,
      refusal: 'ACTIVATION_REGISTER_PENDING',
      pendingCells,
    };
  return { activatable: true, refusal: null, pendingCells };
}

/** True only for a row the signed staging manifest admits. */
export function isFinanceReleaseRowSigned(
  requirementId: string,
  release: FinanceCollectionReleaseAdmission = EMPTY_FINANCE_RELEASE_ADMISSION,
): boolean {
  return release.admitted.has(requirementId);
}
