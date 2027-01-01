import { EMPLOYMENT_OPERATIONS } from './employment-relationships.capabilities';

/**
 * feature-17 FR-008 (BP-GLOBAL-AC-013): global acceptance applicability.
 *
 * Every owned requirement carries exactly one explicit entry per global
 * criterion BP-GLOBAL-AC-001..013. The values below are COPIED from
 * docs/product/PRODUCT_REQUIREMENT_REGISTER.csv (columns BP_GLOBAL_AC_001..013,
 * profile FULL_SCOPE_PROPOSAL_UNAPPROVED) and the spec table "Global acceptance
 * applicability": 001..012 PENDING, 013 APPLIES for all five rows. They are
 * never defaulted: a missing entry is itself a block (see activationBlocked).
 *
 * Changing a PENDING cell is an owner/reviewer disposition (STRUCT-GLOBAL-AC-
 * PENDING, LB-06-K14 / LB-06-K11 receipts), never a code default. N/A must be
 * recorded with a decision receipt and is never inferred from a disabled row.
 */

export const GLOBAL_ACCEPTANCE_CRITERIA = [
  'BP-GLOBAL-AC-001',
  'BP-GLOBAL-AC-002',
  'BP-GLOBAL-AC-003',
  'BP-GLOBAL-AC-004',
  'BP-GLOBAL-AC-005',
  'BP-GLOBAL-AC-006',
  'BP-GLOBAL-AC-007',
  'BP-GLOBAL-AC-008',
  'BP-GLOBAL-AC-009',
  'BP-GLOBAL-AC-010',
  'BP-GLOBAL-AC-011',
  'BP-GLOBAL-AC-012',
  'BP-GLOBAL-AC-013',
] as const;

export type GlobalAcceptanceCriterion =
  (typeof GLOBAL_ACCEPTANCE_CRITERIA)[number];

/** 'NA' is only ever valid with a decision receipt; none exists for feature 17. */
export type ApplicabilityValue = 'APPLIES' | 'NA' | 'PENDING';

export const EMPLOYMENT_REQUIREMENT_IDS = [
  'BP-BLUEPRINT-0216-001',
  'BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001',
  'BP-EMPLOYMENT-DATA-PURPOSE-001',
  'BP-EMPLOYMENT-IDENTITY-LINK-001',
  'BP-EMPLOYMENT-TERMS-001',
] as const;

export type EmploymentRequirementId =
  (typeof EMPLOYMENT_REQUIREMENT_IDS)[number];

export interface ApplicabilityEntry {
  requirementId: EmploymentRequirementId;
  criterion: GlobalAcceptanceCriterion;
  value: ApplicabilityValue;
  /** Where the value was copied from (register row, profile). */
  source: string;
}

const REGISTER = 'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv';
const PROFILE = 'FULL_SCOPE_PROPOSAL_UNAPPROVED';

/**
 * Register row per requirement (1-based CSV line, header = line 1). Kept so a
 * reviewer can re-read the exact cells these entries were copied from.
 */
export const EMPLOYMENT_REGISTER_ROWS: Readonly<
  Record<EmploymentRequirementId, number>
> = {
  'BP-BLUEPRINT-0216-001': 235,
  'BP-EMPLOYMENT-IDENTITY-LINK-001': 236,
  'BP-EMPLOYMENT-TERMS-001': 237,
  'BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001': 238,
  'BP-EMPLOYMENT-DATA-PURPOSE-001': 239,
};

function row(
  requirementId: EmploymentRequirementId,
  values: readonly [
    ApplicabilityValue,
    ApplicabilityValue,
    ApplicabilityValue,
    ApplicabilityValue,
    ApplicabilityValue,
    ApplicabilityValue,
    ApplicabilityValue,
    ApplicabilityValue,
    ApplicabilityValue,
    ApplicabilityValue,
    ApplicabilityValue,
    ApplicabilityValue,
    ApplicabilityValue,
  ],
): ApplicabilityEntry[] {
  const source = `${REGISTER}:${EMPLOYMENT_REGISTER_ROWS[requirementId]} (${PROFILE})`;
  return GLOBAL_ACCEPTANCE_CRITERIA.map((criterion, i) => ({
    requirementId,
    criterion,
    value: values[i],
    source,
  }));
}

const P = 'PENDING' as const;
const A = 'APPLIES' as const;

/**
 * Explicit cells, one tuple per register row, in criterion order 001..013.
 * Written out literally (not generated) so each cell is reviewable.
 */
export const EMPLOYMENT_APPLICABILITY: readonly ApplicabilityEntry[] = [
  ...row('BP-BLUEPRINT-0216-001', [P, P, P, P, P, P, P, P, P, P, P, P, A]),
  ...row('BP-EMPLOYMENT-IDENTITY-LINK-001', [
    P,
    P,
    P,
    P,
    P,
    P,
    P,
    P,
    P,
    P,
    P,
    P,
    A,
  ]),
  ...row('BP-EMPLOYMENT-TERMS-001', [P, P, P, P, P, P, P, P, P, P, P, P, A]),
  ...row('BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001', [
    P,
    P,
    P,
    P,
    P,
    P,
    P,
    P,
    P,
    P,
    P,
    P,
    A,
  ]),
  ...row('BP-EMPLOYMENT-DATA-PURPOSE-001', [
    P,
    P,
    P,
    P,
    P,
    P,
    P,
    P,
    P,
    P,
    P,
    P,
    A,
  ]),
];

type EmploymentOperationId =
  (typeof EMPLOYMENT_OPERATIONS)[keyof typeof EMPLOYMENT_OPERATIONS];

/**
 * Operation -> the requirement rows whose boundary it exercises (spec section
 * "API operations" and the Gherkin per row). BP-BLUEPRINT-0216-001 is a control
 * prerequisite with no operation of its own; it gates linkage because a payee
 * link is a payroll-family surface. An operation not listed here is blocked.
 */
export const EMPLOYMENT_OPERATION_REQUIREMENTS: Readonly<
  Partial<Record<EmploymentOperationId, readonly EmploymentRequirementId[]>>
> = {
  [EMPLOYMENT_OPERATIONS.CREATE]: [
    'BP-EMPLOYMENT-TERMS-001',
    'BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001',
  ],
  [EMPLOYMENT_OPERATIONS.VERSION]: ['BP-EMPLOYMENT-TERMS-001'],
  [EMPLOYMENT_OPERATIONS.READ]: [
    'BP-EMPLOYMENT-TERMS-001',
    'BP-EMPLOYMENT-DATA-PURPOSE-001',
  ],
  [EMPLOYMENT_OPERATIONS.LIST]: [
    'BP-EMPLOYMENT-TERMS-001',
    'BP-EMPLOYMENT-DATA-PURPOSE-001',
  ],
  [EMPLOYMENT_OPERATIONS.PARTITION_READ]: ['BP-EMPLOYMENT-DATA-PURPOSE-001'],
  [EMPLOYMENT_OPERATIONS.PARTITION_WRITE]: ['BP-EMPLOYMENT-DATA-PURPOSE-001'],
  [EMPLOYMENT_OPERATIONS.LINKAGE_PROPOSALS]: [
    'BP-EMPLOYMENT-IDENTITY-LINK-001',
    'BP-BLUEPRINT-0216-001',
  ],
  [EMPLOYMENT_OPERATIONS.LINKAGE_PROPOSE]: [
    'BP-EMPLOYMENT-IDENTITY-LINK-001',
    'BP-BLUEPRINT-0216-001',
  ],
  [EMPLOYMENT_OPERATIONS.LINKAGE_CONFIRM]: [
    'BP-EMPLOYMENT-IDENTITY-LINK-001',
    'BP-BLUEPRINT-0216-001',
  ],
  [EMPLOYMENT_OPERATIONS.EXIT_SCHEDULE]: ['BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001'],
  [EMPLOYMENT_OPERATIONS.EXIT_CANCEL]: ['BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001'],
  [EMPLOYMENT_OPERATIONS.LINKAGE_RECORD]: [
    'BP-EMPLOYMENT-IDENTITY-LINK-001',
    'BP-BLUEPRINT-0216-001',
  ],
  // Reviewer reads of verified links and possible-duplicate signals (Edge
  // Cases: "possible duplicate" signal to an authorized reviewer).
  [EMPLOYMENT_OPERATIONS.LINKAGE_LIST]: ['BP-EMPLOYMENT-IDENTITY-LINK-001'],
  [EMPLOYMENT_OPERATIONS.DUPLICATE_SIGNALS]: [
    'BP-EMPLOYMENT-IDENTITY-LINK-001',
  ],
};

export interface ApplicabilityTables {
  entries: readonly ApplicabilityEntry[];
  operationRequirements: Readonly<
    Record<string, readonly string[] | undefined>
  >;
}

const DEFAULT_TABLES: ApplicabilityTables = {
  entries: EMPLOYMENT_APPLICABILITY,
  operationRequirements: EMPLOYMENT_OPERATION_REQUIREMENTS,
};

/**
 * Deny-by-default activation check. True (blocked) when:
 *  - the operation has no requirement mapping (an operation added later stays
 *    blocked until it is mapped here), or maps to an empty list;
 *  - a mapped requirement lacks an entry for any criterion, or carries more
 *    than one entry for a criterion (ambiguous is never read as satisfied);
 *  - any mapped entry is PENDING.
 */
export function activationBlocked(
  operationId: string,
  tables: ApplicabilityTables = DEFAULT_TABLES,
): boolean {
  if (
    !Object.prototype.hasOwnProperty.call(
      tables.operationRequirements,
      operationId,
    )
  ) {
    return true;
  }
  const requirements = tables.operationRequirements[operationId];
  if (!requirements || requirements.length === 0) return true;
  for (const requirementId of requirements) {
    for (const criterion of GLOBAL_ACCEPTANCE_CRITERIA) {
      const cells = tables.entries.filter(
        (e) => e.requirementId === requirementId && e.criterion === criterion,
      );
      if (cells.length !== 1) return true;
      if (cells[0].value === 'PENDING') return true;
    }
  }
  return false;
}
