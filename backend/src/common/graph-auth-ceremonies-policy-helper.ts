/**
 * BPA-AUTH-CEREMONIES D2 - policy-input and target-contract boundary
 * (non-activating). features/feature-05-auth-ceremonies.md.
 *
 * Pure decision functions for ceremony eligibility, authority separation
 * (FR-001), assurance and purpose-bound step-up. NO I/O: no Prisma, no Nest
 * module, no clock (callers pass `nowMs`), no environment read except the
 * one the caller hands in. It enables no route, navigation item, SDK
 * operation or job and grants no authority by itself:
 *
 * - The ceremony rows and their admission predicate are DELEGATED to
 *   backend/src/auth-ceremonies/ceremony-catalogue.ts (the single catalogue
 *   CeremonyReleaseGuard enforces). This module adds no row, profile or flag.
 * - Authority decisions delegate to capability-decision.helper.ts over the
 *   FR-014 immutable snapshot; there is no parameter through which a token
 *   role label, role rank or parent requirement could enable an operation.
 * - Step-up freshness has no code default (FR-013): a missing, zero or
 *   non-finite configured maximum age denies.
 */
import {
  CEREMONY_ROW_IDS,
  type CeremonyRowId,
  ceremonyFlagsOn,
  ceremonyOperationDisabledError,
  FIRST_SCHOOL_PORTAL_V1,
  isCeremonyRowAdmitted,
} from '../auth-ceremonies/ceremony-catalogue';
import {
  type Decision,
  decideOperation,
  type OperationRequirement,
} from '../auth-ceremonies/capability-decision.helper';
import type {
  Assurance,
  AuthorizationSnapshot,
} from '../auth-ceremonies/authorization-snapshot.helper';

export {
  CEREMONY_ROW_IDS,
  type CeremonyRowId,
  ceremonyFlagsOn,
  ceremonyOperationDisabledError,
  FIRST_SCHOOL_PORTAL_V1,
  isCeremonyRowAdmitted,
};

export const FEATURE_ID = 'BPA-AUTH-CEREMONIES';

/** FR-001 control prerequisite: a requirement row, never a ceremony or grant. */
export const AUTHORITY_SEPARATION_ROW = 'BP-BLUEPRINT-0100-001';

export type RequirementRowId = CeremonyRowId | typeof AUTHORITY_SEPARATION_ROW;

/** Every requirement row the Test Coverage Map names (D2..D5 ac_map). */
export const REQUIREMENT_ROW_IDS: readonly RequirementRowId[] = Object.freeze([
  ...CEREMONY_ROW_IDS,
  AUTHORITY_SEPARATION_ROW,
]);

/**
 * Closed ac_map (Test Coverage Map, one entry per acceptance criterion): AC
 * id -> the requirement row that owns it. 57 entries; an AC is closed only by
 * its own anchor, never by another row's evidence.
 */
export const ACCEPTANCE_MAP: ReadonlyMap<string, RequirementRowId> = new Map<
  string,
  RequirementRowId
>([
  ['BP-APPLICATION-SUBMIT-AC-001', 'BP-APPLICATION-SUBMIT-001'],
  ['BP-BLUEPRINT-0109-R01-AC-001', 'BP-APPLICATION-SUBMIT-001'],
  ['BP-BLUEPRINT-0192-R03-AC-001', 'BP-APPLICATION-SUBMIT-001'],
  ['BP-BLUEPRINT-0193-R01-AC-001', 'BP-APPLICATION-SUBMIT-001'],
  ['BP-BLUEPRINT-0194-R01-AC-001', 'BP-APPLICATION-SUBMIT-001'],
  ['BP-BLUEPRINT-0195-R01-AC-001', 'BP-APPLICATION-SUBMIT-001'],
  ['BP-BLUEPRINT-0200-R01-AC-001', 'BP-APPLICATION-SUBMIT-001'],
  ['BP-BLUEPRINT-0201-R01-AC-001', 'BP-APPLICATION-SUBMIT-001'],
  ['BP-BLUEPRINT-0215-R01-AC-001', 'BP-APPLICATION-SUBMIT-001'],
  ['BP-BLUEPRINT-0470-R01-AC-001', 'BP-APPLICATION-SUBMIT-001'],
  ['BP-BLUEPRINT-0545-R01-AC-001', 'BP-APPLICATION-SUBMIT-001'],
  ['BP-BLUEPRINT-0100-AC-001', 'BP-BLUEPRINT-0100-001'],
  ['BP-IDENTITY-LINK-AC-001', 'BP-IDENTITY-LINK-001'],
  ['BP-BLUEPRINT-0048-R01-AC-001', 'BP-IDENTITY-LINK-001'],
  ['BP-BLUEPRINT-0115-R02-AC-001', 'BP-IDENTITY-LINK-001'],
  ['BP-BLUEPRINT-0453-R02-AC-001', 'BP-IDENTITY-LINK-001'],
  ['BP-BLUEPRINT-0454-R01-AC-001', 'BP-IDENTITY-LINK-001'],
  ['BP-BLUEPRINT-0454-FRESH009-AC-001', 'BP-IDENTITY-LINK-001'],
  ['BP-IDENTITY-MFA-AC-001', 'BP-IDENTITY-MFA-001'],
  ['BP-BLUEPRINT-0101-R03-AC-001', 'BP-IDENTITY-MFA-001'],
  ['BP-BLUEPRINT-0102-R04-AC-001', 'BP-IDENTITY-MFA-001'],
  ['BP-BLUEPRINT-0144-R02-AC-001', 'BP-IDENTITY-MFA-001'],
  ['BP-BLUEPRINT-0148-R01-AC-001', 'BP-IDENTITY-MFA-001'],
  ['BP-BLUEPRINT-0149-R01-AC-001', 'BP-IDENTITY-MFA-001'],
  ['BP-BLUEPRINT-0150-R01-AC-001', 'BP-IDENTITY-MFA-001'],
  ['BP-BLUEPRINT-0151-R01-AC-001', 'BP-IDENTITY-MFA-001'],
  ['BP-BLUEPRINT-0152-R01-AC-001', 'BP-IDENTITY-MFA-001'],
  ['BP-IDENTITY-OAUTH-AC-001', 'BP-IDENTITY-OAUTH-001'],
  ['BP-BLUEPRINT-0101-R01-AC-001', 'BP-IDENTITY-OAUTH-001'],
  ['BP-BLUEPRINT-0102-R02-AC-001', 'BP-IDENTITY-OAUTH-001'],
  ['BP-BLUEPRINT-0114-R01-AC-001', 'BP-IDENTITY-OAUTH-001'],
  ['BP-BLUEPRINT-0453-R01-AC-001', 'BP-IDENTITY-OAUTH-001'],
  ['BP-BLUEPRINT-0419-FRESH006-AC-001', 'BP-IDENTITY-OAUTH-001'],
  ['BP-BLUEPRINT-0453-FRESH009-AC-001', 'BP-IDENTITY-OAUTH-001'],
  ['BP-IDENTITY-PASSKEY-AC-001', 'BP-IDENTITY-PASSKEY-001'],
  ['BP-BLUEPRINT-0101-R02-AC-001', 'BP-IDENTITY-PASSKEY-001'],
  ['BP-BLUEPRINT-0102-R03-AC-001', 'BP-IDENTITY-PASSKEY-001'],
  ['BP-BLUEPRINT-0148-R02-AC-001', 'BP-IDENTITY-PASSKEY-001'],
  ['BP-IDENTITY-PASSWORD-AC-001', 'BP-IDENTITY-PASSWORD-001'],
  ['BP-BLUEPRINT-0042-R01-AC-001', 'BP-IDENTITY-PASSWORD-001'],
  ['BP-BLUEPRINT-0102-R01-AC-001', 'BP-IDENTITY-PASSWORD-001'],
  ['BP-BLUEPRINT-0104-R01-AC-001', 'BP-IDENTITY-PASSWORD-001'],
  ['BP-BLUEPRINT-0113-R02-AC-001', 'BP-IDENTITY-PASSWORD-001'],
  ['BP-BLUEPRINT-0143-R01-AC-001', 'BP-IDENTITY-PASSWORD-001'],
  ['BP-BLUEPRINT-0144-R01-AC-001', 'BP-IDENTITY-PASSWORD-001'],
  ['BP-BLUEPRINT-0145-R01-AC-001', 'BP-IDENTITY-PASSWORD-001'],
  ['BP-IDENTITY-RECOVERY-AC-001', 'BP-IDENTITY-RECOVERY-001'],
  ['BP-BLUEPRINT-0102-R05-AC-001', 'BP-IDENTITY-RECOVERY-001'],
  ['BP-BLUEPRINT-0113-R01-AC-001', 'BP-IDENTITY-RECOVERY-001'],
  ['BP-BLUEPRINT-0116-R01-AC-001', 'BP-IDENTITY-RECOVERY-001'],
  ['BP-BLUEPRINT-0143-R02-AC-001', 'BP-IDENTITY-RECOVERY-001'],
  ['BP-BLUEPRINT-0146-R01-AC-001', 'BP-IDENTITY-RECOVERY-001'],
  ['BP-BLUEPRINT-0147-R01-AC-001', 'BP-IDENTITY-RECOVERY-001'],
  ['BP-BLUEPRINT-0454-R03-AC-001', 'BP-IDENTITY-RECOVERY-001'],
  ['BP-IDENTITY-REPAIR-AC-001', 'BP-IDENTITY-REPAIR-001'],
  ['BP-IDENTITY-UNLINK-AC-001', 'BP-IDENTITY-UNLINK-001'],
  ['BP-BLUEPRINT-0454-R02-AC-001', 'BP-IDENTITY-UNLINK-001'],
]);

export function acceptanceRow(acId: string): RequirementRowId | null {
  return ACCEPTANCE_MAP.get(acId) ?? null;
}

export function acceptanceIdsFor(row: RequirementRowId): string[] {
  return [...ACCEPTANCE_MAP].filter(([, r]) => r === row).map(([ac]) => ac);
}

type Env = Readonly<Record<string, string | undefined>>;

export type EligibilityReason =
  | 'admitted'
  | 'not_catalogued'
  | 'not_in_profile'
  | 'flags_off'
  | 'control_prerequisite';

export interface Eligibility {
  readonly admitted: boolean;
  readonly reason: EligibilityReason;
}

/**
 * Explains, without changing, the catalogue's admission verdict. `admitted`
 * is ALWAYS isCeremonyRowAdmitted(row, env, profile); the reason is derived
 * only to make a refusal observable. The FR-001 row is a control
 * prerequisite: it grants no end-user capability and is never "admitted".
 */
export function ceremonyEligibility(
  row: string | undefined,
  env: Env,
  profile: string = FIRST_SCHOOL_PORTAL_V1,
): Eligibility {
  if (row === AUTHORITY_SEPARATION_ROW) {
    return { admitted: false, reason: 'control_prerequisite' };
  }
  const admitted = isCeremonyRowAdmitted(row, env, profile);
  if (admitted) return { admitted, reason: 'admitted' };
  if (
    row === undefined ||
    !(CEREMONY_ROW_IDS as readonly string[]).includes(row)
  ) {
    return { admitted, reason: 'not_catalogued' };
  }
  const flagsOn = ceremonyFlagsOn(env);
  // Flags on and still refused: the profile does not list the row.
  if (flagsOn) return { admitted, reason: 'not_in_profile' };
  // Flags off: report not_in_profile when the flags could never admit it.
  const withFlags = isCeremonyRowAdmitted(
    row,
    { BFF_WEB_SESSION_ENABLED: 'true', BFF_CEREMONIES_ENABLED: 'true' },
    profile,
  );
  return { admitted, reason: withFlags ? 'flags_off' : 'not_in_profile' };
}

/**
 * Pre-principal ceremonies (spec Authorization predicate): opaque, isolated,
 * abuse-bounded; they authenticate and therefore carry no capability check.
 */
const PRE_PRINCIPAL_ROWS: ReadonlySet<string> = new Set([
  'BP-IDENTITY-PASSWORD-001',
  'BP-IDENTITY-RECOVERY-001',
]);

/**
 * Authority-changing identity operations (SC-006, Delegation ceiling): aal2
 * plus a fresh purpose-bound step-up. MFA factor replace/remove keeps its
 * existing session-proof gate (MfaPolicyGuard proof mode).
 */
const AUTHORITY_CHANGING_ROWS: ReadonlySet<string> = new Set([
  'BP-IDENTITY-LINK-001',
  'BP-IDENTITY-UNLINK-001',
  'BP-IDENTITY-REPAIR-001',
  'BP-SUPPORT-EXCEPTIONAL-ACCESS-001',
]);

export type OperationClass =
  'PRE_PRINCIPAL' | 'PRINCIPAL' | 'AUTHORITY_CHANGING';

export function operationClass(row: CeremonyRowId): OperationClass {
  if (PRE_PRINCIPAL_ROWS.has(row)) return 'PRE_PRINCIPAL';
  if (AUTHORITY_CHANGING_ROWS.has(row)) return 'AUTHORITY_CHANGING';
  return 'PRINCIPAL';
}

/**
 * FR-001: authentication (a provider subject), principal binding and
 * authorization are separate. The decision reads ONLY the FR-014 snapshot
 * and the exact requirement; a valid subject with no live capability gets
 * nothing. Extra inputs a caller might offer (token role labels, a parent
 * requirement) are accepted only to prove they are ignored.
 */
export function authorityDecision(
  snapshot: AuthorizationSnapshot | undefined,
  need: OperationRequirement,
  _ignored?: { tokenRoleLabel?: string; parentRequirement?: string },
): Decision {
  return decideOperation(snapshot, need);
}

const RANK: Readonly<Record<Assurance, number>> = { aal1: 1, aal2: 2 };

/** Assurance never upgrades from a client claim; unknown values fail. */
export function assuranceSatisfied(
  actual: unknown,
  minimum: Assurance,
): boolean {
  return (
    (actual === 'aal1' || actual === 'aal2') && RANK[actual] >= RANK[minimum]
  );
}

export interface StepUpInput {
  readonly assurance: Assurance;
  /** Server-recorded step-up, or null. */
  readonly stepUp: { readonly purpose: string; readonly atMs: number } | null;
  /** The exact purpose of the operation being authorized. */
  readonly purpose: string;
  readonly nowMs: number;
  /** Configured maximum age; there is no code default. */
  readonly maxAgeMs: number | undefined;
}

export type StepUpVerdict =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly reason:
        'ASSURANCE' | 'NO_STEP_UP' | 'PURPOSE' | 'STALE' | 'UNCONFIGURED';
    };

export function stepUpSatisfied(input: StepUpInput): StepUpVerdict {
  const max = input.maxAgeMs;
  if (typeof max !== 'number' || !Number.isFinite(max) || max <= 0) {
    return { ok: false, reason: 'UNCONFIGURED' };
  }
  if (!assuranceSatisfied(input.assurance, 'aal2')) {
    return { ok: false, reason: 'ASSURANCE' };
  }
  if (!input.stepUp) return { ok: false, reason: 'NO_STEP_UP' };
  if (input.stepUp.purpose !== input.purpose)
    return { ok: false, reason: 'PURPOSE' };
  const age = input.nowMs - input.stepUp.atMs;
  // A future-dated proof is not fresher; it is untrustworthy.
  if (!Number.isFinite(age) || age < 0 || age > max) {
    return { ok: false, reason: 'STALE' };
  }
  return { ok: true };
}

/**
 * The full target contract for one ceremony row, composed from the pieces
 * above: admitted by the catalogue, then by class: pre-principal rows need no
 * snapshot; principal rows need the snapshot capability decision; authority
 * changing rows additionally need aal2 and a fresh purpose-bound step-up.
 */
export function ceremonyTargetVerdict(input: {
  row: CeremonyRowId;
  env: Env;
  profile?: string;
  snapshot?: AuthorizationSnapshot;
  need?: OperationRequirement;
  stepUp?: Omit<StepUpInput, 'assurance'>;
}): { allowed: true } | { allowed: false; reason: string } {
  const eligibility = ceremonyEligibility(input.row, input.env, input.profile);
  if (!eligibility.admitted)
    return { allowed: false, reason: eligibility.reason };
  const cls = operationClass(input.row);
  if (cls === 'PRE_PRINCIPAL') return { allowed: true };
  if (!input.need) return { allowed: false, reason: 'NO_REQUIREMENT' };
  const decision = authorityDecision(input.snapshot, input.need);
  if (!decision.allowed) return decision;
  if (cls === 'AUTHORITY_CHANGING') {
    if (!input.stepUp || !input.snapshot)
      return { allowed: false, reason: 'NO_STEP_UP' };
    const step = stepUpSatisfied({
      ...input.stepUp,
      assurance: input.snapshot.assurance,
    });
    if (!step.ok) return { allowed: false, reason: step.reason };
  }
  return { allowed: true };
}
