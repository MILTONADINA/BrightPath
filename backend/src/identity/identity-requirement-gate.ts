import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Feature 21 (features/feature-21-identity-relationships.md) per-requirement
 * release gate.
 *
 * FR-005 (BP-RELEASE-AC-001): a requirement not named by an approved release
 * profile has no reachable success path. FR-008 (BP-GLOBAL-AC-013): every
 * requirement carries one applicability entry per global criterion, and a
 * PENDING cell blocks activation.
 *
 * The applicability rows below are copied from the spec section "Global
 * acceptance applicability". No release profile is signed in this build
 * (ADR-007 is Proposed, PROFILE-R1 is an owner act), so the admitted set is
 * empty and every operation of this feature answers the registered
 * disabled-operation response (O-53-4 / DC-5: 404 RELEASE.OPERATION.DISABLED)
 * before any domain read.
 */

export const GLOBAL_CRITERIA = [
  '001',
  '002',
  '003',
  '004',
  '005',
  '006',
  '007',
  '008',
  '009',
  '010',
  '011',
  '012',
  '013',
] as const;
export type GlobalCriterion = (typeof GLOBAL_CRITERIA)[number];

export type Applicability = 'APPLIES' | 'PENDING';

export const IDENTITY_REQUIREMENT_IDS = [
  'BP-ACCOUNT-AGE-TRANSITION-001',
  'BP-ACCOUNT-CONTACT-001',
  'BP-ACCOUNT-MULTITENANT-001',
  'BP-ACCOUNT-STATUS-001',
  'BP-GUARDIAN-LINK-001',
  'BP-PAYER-LINK-001',
  'BP-PRINCIPAL-BIND-001',
  'BP-EMERGENCY-CONTACT-LINK-001',
  'BP-PICKUP-LINK-001',
  'BP-SPONSOR-LINK-001',
  'BP-INVITATION-ACCEPT-001',
  'BP-INVITATION-ISSUE-001',
  // Owner ruling O10 staff assist (INV-AUTHZ-154): not a list A row, disabled
  // until a signed profile admits it.
  'BP-IDENTITY-RECOVERY-ASSIST-001',
  'BP-INVITATION-REISSUE-001',
] as const;
export type IdentityRequirementId = (typeof IDENTITY_REQUIREMENT_IDS)[number];
export type CellOverrides = Partial<
  Record<
    IdentityRequirementId,
    Readonly<Partial<Record<GlobalCriterion, Applicability>>>
  >
>;

/** FIRST_SCHOOL_PORTAL_V1 position (spec "Release Status"); never an enablement. */
export type ProfilePosition =
  | 'LIST_A_PROPOSED_ENABLED'
  | 'LIST_B_OWNER_DECISION_CANDIDATE'
  | 'LIST_C_DISABLED'
  | 'NOT_LISTED_DISABLED';

export interface RequirementApplicability {
  recordKind: 'ATOMIC_REQUIREMENT';
  registerProfile:
    'PILOT_TEMPLATE_UNAPPROVED' | 'FULL_SCOPE_PROPOSAL_UNAPPROVED';
  position: ProfilePosition;
  cells: Readonly<Record<GlobalCriterion, Applicability>>;
}

function cells(pending: readonly GlobalCriterion[]) {
  const out = {} as Record<GlobalCriterion, Applicability>;
  for (const criterion of GLOBAL_CRITERIA) {
    out[criterion] = pending.includes(criterion) ? 'PENDING' : 'APPLIES';
  }
  return Object.freeze(out);
}

const PILOT_PENDING_005_006 = cells(['005', '006']);
const FULL_SCOPE_PENDING = cells([
  '001',
  '002',
  '003',
  '004',
  '005',
  '006',
  '007',
  '008',
  '009',
  '010',
  '011',
  '012',
]);
const INVITATION_PENDING_005 = cells(['005']);
// BP-INVITATION-ISSUE-001 AC-005 settled APPLIES by the owner's signed receipt
// docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md (STRUCT-GLOBAL-AC-PENDING).
const OWNER_SETTLED_ALL_APPLIES = cells([]);

function pilot(position: ProfilePosition, c = PILOT_PENDING_005_006) {
  return {
    recordKind: 'ATOMIC_REQUIREMENT' as const,
    registerProfile: 'PILOT_TEMPLATE_UNAPPROVED' as const,
    position,
    cells: c,
  };
}

function fullScope(): RequirementApplicability {
  return {
    recordKind: 'ATOMIC_REQUIREMENT',
    registerProfile: 'FULL_SCOPE_PROPOSAL_UNAPPROVED',
    position: 'NOT_LISTED_DISABLED',
    cells: FULL_SCOPE_PENDING,
  };
}

/** Exactly one entry per requirement and global criterion (FR-008). */
export const IDENTITY_REQUIREMENT_APPLICABILITY: Readonly<
  Record<IdentityRequirementId, RequirementApplicability>
> = Object.freeze({
  'BP-ACCOUNT-AGE-TRANSITION-001': pilot('LIST_C_DISABLED'),
  'BP-ACCOUNT-CONTACT-001': pilot('LIST_B_OWNER_DECISION_CANDIDATE'),
  'BP-ACCOUNT-MULTITENANT-001': pilot('LIST_C_DISABLED'),
  'BP-ACCOUNT-STATUS-001': pilot('LIST_B_OWNER_DECISION_CANDIDATE'),
  'BP-GUARDIAN-LINK-001': pilot('LIST_B_OWNER_DECISION_CANDIDATE'),
  'BP-PAYER-LINK-001': pilot('LIST_C_DISABLED'),
  'BP-PRINCIPAL-BIND-001': pilot('LIST_B_OWNER_DECISION_CANDIDATE'),
  'BP-EMERGENCY-CONTACT-LINK-001': fullScope(),
  'BP-PICKUP-LINK-001': fullScope(),
  'BP-SPONSOR-LINK-001': fullScope(),
  'BP-INVITATION-ACCEPT-001': pilot(
    'LIST_A_PROPOSED_ENABLED',
    INVITATION_PENDING_005,
  ),
  'BP-INVITATION-ISSUE-001': pilot(
    'LIST_A_PROPOSED_ENABLED',
    OWNER_SETTLED_ALL_APPLIES,
  ),
  'BP-IDENTITY-RECOVERY-ASSIST-001': fullScope(),
  'BP-INVITATION-REISSUE-001': fullScope(),
});

/**
 * Requirements admitted by a signed release profile. Empty: no profile is
 * signed (PROFILE-R1-ENVELOPE is owner-only). This is deliberately a frozen
 * constant with no environment switch, so a deployment variable, role label
 * or client flag can never enable an operation (FR-005).
 */
/**
 * A set whose contents cannot change after construction. Object.freeze does
 * not stop Set.prototype.add, so every admission set is built with this.
 */
class SealedSet<T> extends Set<T> {
  private sealed?: true;
  constructor(values: Iterable<T> = []) {
    super(values);
    this.sealed = true;
    Object.freeze(this);
  }
  override add(value: T): this {
    if (this.sealed) throw new TypeError('Admission set is immutable');
    return super.add(value);
  }
  override delete(): boolean {
    throw new TypeError('Admission set is immutable');
  }
  override clear(): void {
    throw new TypeError('Admission set is immutable');
  }
}

export function immutableSet<T>(values: Iterable<T> = []): ReadonlySet<T> {
  return new SealedSet(values);
}

export const SIGNED_PROFILE_ADMITTED_REQUIREMENTS: ReadonlySet<IdentityRequirementId> =
  immutableSet<IdentityRequirementId>();

/** True only when the profile names the row AND no global cell is PENDING. */
export function isRequirementAdmitted(
  requirement: IdentityRequirementId,
  admitted: ReadonlySet<IdentityRequirementId> = SIGNED_PROFILE_ADMITTED_REQUIREMENTS,
  cellOverrides: CellOverrides = {},
): boolean {
  const entry = IDENTITY_REQUIREMENT_APPLICABILITY[requirement];
  if (!entry) return false;
  if (!admitted.has(requirement)) return false;
  return GLOBAL_CRITERIA.every(
    (c) => (cellOverrides[requirement]?.[c] ?? entry.cells[c]) === 'APPLIES',
  );
}

/** The single, byte-identical disabled-operation refusal (O-53-4, DC-5). */
export const OPERATION_DISABLED_MESSAGE =
  'This operation is not available in this release.';

export function operationDisabled(): DomainException {
  return new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    OPERATION_DISABLED_MESSAGE,
  );
}

/** Throw the registered refusal before any domain read when not admitted. */
export function assertRequirementAdmitted(
  requirement: IdentityRequirementId,
  admitted: ReadonlySet<IdentityRequirementId> = SIGNED_PROFILE_ADMITTED_REQUIREMENTS,
  cellOverrides: CellOverrides = {},
): void {
  if (!isRequirementAdmitted(requirement, admitted, cellOverrides)) {
    throw operationDisabled();
  }
}
