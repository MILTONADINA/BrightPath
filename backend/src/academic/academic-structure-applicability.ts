/**
 * FR-008 (BP-GLOBAL-AC-013) for feature 02: the applicability cells of the two
 * academic-structure requirement rows, transcribed from
 * docs/product/PRODUCT_REQUIREMENT_REGISTER.csv lines 20 (BP-ASSESSMENT-DEFINE-001)
 * and 21 (BP-ASSESSMENT-POLICY-001). A PENDING cell is an open owner or reviewer
 * disposition: it blocks activation of its row in a release-restricted runtime,
 * whatever the signed manifest enables (INV-AUTHZ-190 keeps the cell term
 * deny-only). Nothing here may become APPLIES without the governed register
 * rebind; academic-structure-applicability.repo-contract.test.ts pins every cell
 * to the CSV.
 */
import type { AcademicCatalogueOperationId } from '../common/capabilities/academic-structure.capabilities';

export type AcademicApplicabilityValue = 'APPLIES' | 'PENDING';

export const ACADEMIC_GLOBAL_ACCEPTANCE_CRITERIA: readonly string[] =
  Object.freeze(
    Array.from(
      { length: 13 },
      (_, i) => `BP_GLOBAL_AC_${String(i + 1).padStart(3, '0')}`,
    ),
  );

function row(
  pending: readonly number[],
): Readonly<Record<string, AcademicApplicabilityValue>> {
  return Object.freeze(
    Object.fromEntries(
      ACADEMIC_GLOBAL_ACCEPTANCE_CRITERIA.map(
        (criterion, i): [string, AcademicApplicabilityValue] => [
          criterion,
          pending.includes(i + 1) ? 'PENDING' : 'APPLIES',
        ],
      ),
    ),
  );
}

/** One 1-based CSV line per owned requirement row. */
export const ACADEMIC_REGISTER_ROWS: Readonly<Record<string, number>> =
  Object.freeze({
    'BP-ASSESSMENT-DEFINE-001': 20,
    'BP-ASSESSMENT-POLICY-001': 21,
  });

export const ACADEMIC_STRUCTURE_APPLICABILITY: Readonly<
  Record<string, Readonly<Record<string, AcademicApplicabilityValue>>>
> = Object.freeze({
  'BP-ASSESSMENT-DEFINE-001': row([5, 6]),
  'BP-ASSESSMENT-POLICY-001': row([5, 6]),
});

/** The requirement row each academic catalogue operation belongs to. */
export const ACADEMIC_OPERATION_REQUIREMENT: Readonly<
  Record<AcademicCatalogueOperationId, string>
> = Object.freeze({
  'academic.assessment_policy.publish': 'BP-ASSESSMENT-POLICY-001',
  'academic.assessment_policy.supersede': 'BP-ASSESSMENT-POLICY-001',
  'academic.assessment_policy.list': 'BP-ASSESSMENT-POLICY-001',
  'academic.assessment_policy.get': 'BP-ASSESSMENT-POLICY-001',
  'academic.assessment_definition.define': 'BP-ASSESSMENT-DEFINE-001',
  'academic.assessment_definition.change': 'BP-ASSESSMENT-DEFINE-001',
  'academic.assessment_definition.list': 'BP-ASSESSMENT-DEFINE-001',
  'academic.assessment_definition.versions': 'BP-ASSESSMENT-DEFINE-001',
  'academic.assessment_definition.preview': 'BP-ASSESSMENT-DEFINE-001',
  'academic.assessment_assignment.list_mine': 'BP-ASSESSMENT-DEFINE-001',
  'academic.assessment_assignment.list_holders': 'BP-ASSESSMENT-DEFINE-001',
  'academic.assessment_assignment.list_school': 'BP-ASSESSMENT-DEFINE-001',
});

/** True only when every global-acceptance cell of the operation's row APPLIES. */
export function academicRowActivatable(
  operation: AcademicCatalogueOperationId,
): boolean {
  const cells =
    ACADEMIC_STRUCTURE_APPLICABILITY[ACADEMIC_OPERATION_REQUIREMENT[operation]];
  if (!cells) return false;
  return ACADEMIC_GLOBAL_ACCEPTANCE_CRITERIA.every(
    (criterion) => cells[criterion] === 'APPLIES',
  );
}
