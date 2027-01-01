import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { INSTITUTION_SETUP_CAPABILITIES } from '../common/capabilities/institution-model-setup.capabilities';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  type ApplicabilityVerdict,
  type GlobalAcCell,
  type InstitutionTaxonomy,
  GLOBAL_AC_CELLS,
  evaluateActivationApplicability,
  evaluateOperationAccess,
} from '../common/graph-institution-model-policy-helper';
import {
  type InstitutionType,
  RESTRICTED_INSTITUTION_TYPES,
  taxonomyFamilyOf,
} from './organization-institutions-taxonomy.constants';

/**
 * FR-021 activation-applicability blocker (feature 62).
 *
 * An institution-model operation runs only when BOTH hold:
 *  1. its requirement row is activatable: every BP_GLOBAL_AC_001..012 cell is
 *     APPLIES with evidence or N/A with a decision receipt
 *     (STRUCT-GLOBAL-AC-PENDING; N/A is never inferred from a disabled feature);
 *  2. the signed release profile admits the exact operation and each of its
 *     dependencies (FR-003, via evaluateOperationAccess). In the draft
 *     FIRST_SCHOOL_PORTAL_V1 a pre-primary, college, polytechnic, TVET or
 *     university classification adds a tier dependency the profile must also
 *     admit, so those operations stay denied regardless of table data.
 *
 * The taxonomy value is passed to evaluateOperationAccess for the audit trail
 * only; it can add a dependency (deny more) but never removes one.
 *
 * The decision is made BEFORE any domain read and answers the single
 * disabled-operation response (O-53-4 target: 404 RELEASE.OPERATION.DISABLED).
 */

/**
 * Snapshot of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv for the rows this
 * group serves. Every BP_GLOBAL_AC_001..012 cell is PENDING there today. A cell
 * changes only through the register and the owner receipts, never here.
 */
const ALL_PENDING: Readonly<Partial<Record<GlobalAcCell, string>>> =
  Object.fromEntries(GLOBAL_AC_CELLS.map((cell) => [cell, 'PENDING']));

export const REGISTER_APPLICABILITY_SNAPSHOT: Readonly<
  Record<string, Readonly<Partial<Record<GlobalAcCell, string>>>>
> = {
  'BP-BLUEPRINT-0495-001': ALL_PENDING,
  'BP-BLUEPRINT-0496-001': ALL_PENDING,
  'BP-BLUEPRINT-0497-001': ALL_PENDING,
};

/** What the gate reads; injected so the signed profile can replace it. */
export interface InstitutionActivationSource {
  /** Operations admitted by the signed release profile (none exists yet). */
  readonly admittedOperations: readonly string[];
  /** Register cells for a requirement row; an unknown row has no cells. */
  cellsFor(rowId: string): Readonly<Partial<Record<GlobalAcCell, string>>>;
  /**
   * The set-up operations (no tier dependency) run outside a release-restricted
   * runtime. In one, the two rules above decide, as before.
   */
  readonly setupOpenOutsideRelease?: boolean;
}

// The subject resolver has no caller and no holder, so it stays closed.
const SETUP_OPERATIONS: ReadonlySet<string> = new Set(
  Object.values(INSTITUTION_SETUP_CAPABILITIES).filter(
    (id) => id !== INSTITUTION_SETUP_CAPABILITIES.POLICY_RESOLVE,
  ),
);

/** No approved, signed release profile exists, so nothing is admitted. */
export const DEFAULT_INSTITUTION_ACTIVATION_SOURCE: InstitutionActivationSource =
  {
    admittedOperations: [],
    cellsFor: (rowId) => REGISTER_APPLICABILITY_SNAPSHOT[rowId] ?? {},
  };

/** The wired source: nothing admitted by a profile, set-up open in development. */
export const SETUP_ACTIVATION_SOURCE: InstitutionActivationSource = {
  ...DEFAULT_INSTITUTION_ACTIVATION_SOURCE,
  setupOpenOutsideRelease: true,
};

export const INSTITUTION_ACTIVATION_SOURCE = Symbol(
  'INSTITUTION_ACTIVATION_SOURCE',
);

/** Dependency a restricted tier adds; the profile must admit it explicitly. */
export function tierDependencyOf(type: InstitutionType): string | null {
  return (RESTRICTED_INSTITUTION_TYPES as readonly string[]).includes(type)
    ? `institution_model.tier.${type.toLowerCase()}`
    : null;
}

export interface InstitutionOperationRequest {
  readonly operation: string;
  readonly rowId: string;
  /** Current or requested classification, when the operation has one. */
  readonly institutionType?: InstitutionType | null;
  readonly dependencies?: readonly string[];
}

export type InstitutionOperationRefusal =
  'row_not_activatable' | 'operation_not_admitted' | 'dependency_not_admitted';

export interface InstitutionOperationVerdict {
  readonly allowed: boolean;
  readonly refusal: InstitutionOperationRefusal | null;
  readonly applicability: ApplicabilityVerdict;
}

export function evaluateInstitutionOperation(
  request: InstitutionOperationRequest,
  source: InstitutionActivationSource,
): InstitutionOperationVerdict {
  const applicability = evaluateActivationApplicability(
    source.cellsFor(request.rowId),
  );
  if (!applicability.activatable) {
    return { allowed: false, refusal: 'row_not_activatable', applicability };
  }
  const tier = request.institutionType
    ? tierDependencyOf(request.institutionType)
    : null;
  const taxonomy: InstitutionTaxonomy = request.institutionType
    ? taxonomyFamilyOf(request.institutionType)
    : 'school';
  const access = evaluateOperationAccess({
    operation: request.operation,
    taxonomy,
    admittedOperations: source.admittedOperations,
    dependencies: [...(request.dependencies ?? []), ...(tier ? [tier] : [])],
  });
  return { allowed: access.allowed, refusal: access.refusal, applicability };
}

const logger = new Logger('InstitutionActivationGate');

/** Hashed reference: denial logs carry no identifiers or payloads. */
export function hashedReference(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 16);
}

/** Throws the disabled-operation response unless the operation is admitted. */
export function assertInstitutionOperationAdmitted(
  request: InstitutionOperationRequest,
  source: InstitutionActivationSource,
  reference: string,
): void {
  if (
    source.setupOpenOutsideRelease &&
    SETUP_OPERATIONS.has(request.operation) &&
    !(request.institutionType && tierDependencyOf(request.institutionType)) &&
    !isReleaseRestrictedRuntime(process.env)
  )
    return;
  const verdict = evaluateInstitutionOperation(request, source);
  if (verdict.allowed) return;
  logger.warn(
    JSON.stringify({
      event: 'institution_operation_denied',
      operation: request.operation,
      denial_class: verdict.refusal,
      ref: hashedReference(reference),
    }),
  );
  throw new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    'This operation is not enabled for this release.',
    { operation: request.operation },
  );
}
