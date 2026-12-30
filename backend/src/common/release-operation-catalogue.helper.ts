/**
 * BPA-TYPED-OFFLINE D3 - closed, versioned operation catalogue (FR-007,
 * FR-008, FR-009, FR-012; US-39.3).
 *
 * Pure verdict functions. No Prisma, no Nest, no clock (callers pass `now`),
 * no network. Nothing here ENABLES an operation: an entry only becomes
 * executable when a validated, activated release manifest admits its exact
 * `catalogue_operation_id` (release-manifest-validation.helper.ts) and the
 * operation gate below says ALLOW. Role labels, controller prefixes, route
 * families, parent labels and feature flags never create authority here.
 *
 * Spec: features/feature-39-typed-offline.md (ADR-007 sections 3, 4, 7).
 */

import {
  authenticationClassEntryFindings,
  type AuthenticationClass,
} from './release-operation-authentication-class.helper';
import type { CONTROL_PLANE_V4_PREREQUISITE_BINDINGS } from '../release-authority/boot-policy-v4.helper';

type PrerequisiteBindings = typeof CONTROL_PLANE_V4_PREREQUISITE_BINDINGS;
export type ControlPlaneBinding = Extract<
  {
    [Operation in keyof PrerequisiteBindings]: {
      operation: Operation;
      purpose: PrerequisiteBindings[Operation][0];
      extra_authority: PrerequisiteBindings[Operation][1];
    };
  }[keyof PrerequisiteBindings],
  { purpose: string }
>;

// --------------------------------------------------------------- vocabulary

/** FR-007: every executable operation class the catalogue must cover. */
export const OPERATION_CLASSES = [
  'PUBLIC',
  'AUTHENTICATION_BFF',
  'BUSINESS_HTTP',
  'GENERIC_SYNC',
  'FILE_BYTE_CONTROL',
  'EXPORT_DOWNLOAD',
  'EVENT_PUSH',
  'SCHEDULED_JOB',
  'PROVIDER_CALLBACK',
  'PROVIDER_OUTBOUND',
  'RECONCILIATION_RECOVERY',
  'RELEASE_CONTROL',
] as const;
export type OperationClass = (typeof OPERATION_CLASSES)[number];

/**
 * FR-012: the bootstrap/meta routes that MUST carry an explicit class and a
 * least-privilege boot/admission rule; none is implicitly public or exempt.
 */
export const BOOT_ROUTE_KINDS = [
  'BOOTSTRAP',
  'HEALTH',
  'VERSION_POLICY',
  'LEAD',
  'AUTHENTICATION',
  'CALLBACK',
  'RECONCILIATION',
  'EMERGENCY_DISABLE',
] as const;
export type BootRouteKind = (typeof BOOT_ROUTE_KINDS)[number];

/** OWNER-API-001: declared mutation effect class. */
export type EffectClass = 'NONE' | 'ZERO_OR_ONE' | 'BOUNDED_GRAPH';

/**
 * Profile-scope kind (ADR-007 §§3, 6), separate from the authentication class
 * (release-operation-authentication-class.helper). `PUBLICATION` is the
 * ADR's cohort-free baseline scope. `PRE_PRINCIPAL` here is NOT the
 * authentication class and admits nothing (ADR-007 §7: "a catalogue
 * `scope_kind` of `PRE_PRINCIPAL` ... never makes an operation
 * `PRE_PRINCIPAL` on its own"); it stays only on entries to which the ADR
 * assigns no profile-scope kind, pending an amendment.
 */
export type ScopeKind =
  | 'CONTROL_PLANE'
  | 'PUBLICATION'
  | 'PRE_PRINCIPAL'
  | 'TENANT'
  | 'TENANT_SCHOOL'
  | 'TENANT_SCHOOL_RESOURCE';

export type BootRule =
  | 'TCB_ONLY'
  | 'PROBE_NO_TENANT_DATA'
  | 'PRE_PRINCIPAL_THROTTLED'
  | 'PROVIDER_AUTHENTICATED'
  | 'RECONCILE_INITIATED_ONLY'
  | 'OPERATOR_LOCAL_POLICY'
  | 'MANIFEST_ADMITTED';

export interface CatalogueEntry {
  /** Immutable identity; never a route, prefix or family. */
  catalogue_operation_id: string;
  operation_class: OperationClass;
  /** Exact artifact member that binds this operation (e.g. backend@digest). */
  artifact_member: string;
  /** Exact binding, e.g. `POST /sync/record/:table` or `job:outbox-drain`. */
  binding: string;
  client_versions: readonly string[];
  requirement_id: string;
  acceptance_ids: readonly string[];
  scope_kind: ScopeKind;
  /**
   * ADR-007 §§3, 7 authentication class. Required for every release
   * catalogue entry (authenticationClassFindings at startup and build);
   * optional in the type only so stand-alone fixtures stay valid.
   */
  authentication_class?: AuthenticationClass;
  dependencies: readonly string[];
  data_class: string;
  effect_class: EffectClass;
  /** Finite bound for BOUNDED_GRAPH (retries never expand it). */
  effect_bound?: number;
  idempotency: 'NONE' | 'INTENT_ID';
  gates: readonly string[];
  audit_policy: string;
  signals: readonly string[];
  recovery_path: string;
  // FR-009 authorization contract
  purpose: string;
  resource_scope: string;
  duty_separation: string;
  projection: string;
  effect_time_revalidation: readonly RevalidationKind[];
  /** FR-012: required for every boot/meta route. */
  boot_route_kind?: BootRouteKind;
  boot_rule?: BootRule;
  /** Amendment 4: literal operation/purpose/authority pairs, never request-selected. */
  control_plane?: {
    kind: 'AUTHORITY' | 'PROVISIONING' | 'PREREQUISITE';
    bindings: readonly ControlPlaneBinding[];
  };
  /** Retained feature-39 bindings are discovery only, never execution authority. */
  deny_only?: true;
  /** Amendment 6: machine-only closed class; never profile-scope vocabulary. */
  scheduled_control_plane?: {
    purpose: null;
    extra_authority: 'EXACT_JOB_SCHEDULER_CREDENTIAL';
    period_seconds: number;
    item_idempotency: string;
  };
  /** Two aliases of one semantic operation share the id and these facts. */
  semantic_digest: string;
}

export type RevalidationKind =
  'ENTITLEMENT' | 'RELATIONSHIP' | 'PROFILE' | 'PROVIDER_GATE';

export type CatalogueDefect =
  | 'MISSING_MAPPING'
  | 'DUPLICATE_ID'
  | 'DUPLICATE_BINDING'
  | 'UNRECOGNIZED_BINDING'
  | 'CYCLIC_DEPENDENCY'
  | 'UNKNOWN_DEPENDENCY'
  | 'FAMILY_ONLY_BINDING'
  | 'WRONG_ARTIFACT'
  | 'INCOMPLETE_METADATA'
  | 'MISSING_AUTHORIZATION_CONTRACT'
  | 'BOOT_ROUTE_UNCLASSED'
  | 'ALIAS_SEMANTICS_DIFFER'
  | 'UNBOUNDED_EFFECT'
  | 'CALLBACK_UNAUTHENTICATED'
  | 'AUTHENTICATION_CLASS_MISSING'
  | 'AUTHENTICATION_CLASS_INVALID';

export interface CatalogueFinding {
  defect: CatalogueDefect;
  subject: string;
  detail?: string;
}

const ID_PATTERN = /^[a-z][a-z0-9]*(\.[a-z0-9_-]+){2,}$/;
const FAMILY_MARKERS = ['*', '**', '/:any', '(.*)'];

// ---------------------------------------------------------- entry contract

const METADATA_FIELDS = [
  'artifact_member',
  'binding',
  'requirement_id',
  'data_class',
  'audit_policy',
  'recovery_path',
  'semantic_digest',
] as const;

const AUTHZ_FIELDS = [
  'purpose',
  'resource_scope',
  'duty_separation',
  'projection',
] as const;

function blank(value: unknown): boolean {
  return typeof value !== 'string' || value.trim().length === 0;
}

/**
 * FR-009 / BP-BLUEPRINT-0129-R01-AC-001: refuse an entry missing purpose,
 * resource scope, duty separation, projection or effect-time revalidation.
 */
export function validateCatalogueEntry(
  entry: CatalogueEntry,
): CatalogueFinding[] {
  const out: CatalogueFinding[] = [];
  const id = entry.catalogue_operation_id;
  if (blank(id) || !ID_PATTERN.test(id)) {
    out.push({
      defect: 'INCOMPLETE_METADATA',
      subject: String(id),
      detail: 'catalogue_operation_id',
    });
  }
  for (const field of METADATA_FIELDS) {
    if (blank(entry[field]))
      out.push({ defect: 'INCOMPLETE_METADATA', subject: id, detail: field });
  }
  if (
    !Array.isArray(entry.acceptance_ids) ||
    entry.acceptance_ids.length === 0
  ) {
    out.push({
      defect: 'INCOMPLETE_METADATA',
      subject: id,
      detail: 'acceptance_ids',
    });
  }
  if (!Array.isArray(entry.signals) || entry.signals.length === 0) {
    out.push({ defect: 'INCOMPLETE_METADATA', subject: id, detail: 'signals' });
  }
  for (const field of AUTHZ_FIELDS) {
    if (blank(entry[field])) {
      out.push({
        defect: 'MISSING_AUTHORIZATION_CONTRACT',
        subject: id,
        detail: field,
      });
    }
  }
  if (
    !Array.isArray(entry.effect_time_revalidation) ||
    entry.effect_time_revalidation.length === 0
  ) {
    out.push({
      defect: 'MISSING_AUTHORIZATION_CONTRACT',
      subject: id,
      detail: 'effect_time_revalidation',
    });
  }
  if (
    FAMILY_MARKERS.some((m) => entry.binding?.includes(m)) ||
    /\/$/.test(entry.binding ?? '')
  ) {
    out.push({
      defect: 'FAMILY_ONLY_BINDING',
      subject: id,
      detail: entry.binding,
    });
  }
  if (
    entry.effect_class === 'BOUNDED_GRAPH' &&
    !(Number.isInteger(entry.effect_bound) && (entry.effect_bound ?? 0) > 0)
  ) {
    out.push({ defect: 'UNBOUNDED_EFFECT', subject: id });
  }
  if (entry.effect_class !== 'NONE' && entry.idempotency !== 'INTENT_ID') {
    out.push({
      defect: 'INCOMPLETE_METADATA',
      subject: id,
      detail: 'idempotency',
    });
  }
  if (
    entry.operation_class === 'PROVIDER_CALLBACK' &&
    (entry.boot_rule !== 'PROVIDER_AUTHENTICATED' ||
      entry.idempotency !== 'INTENT_ID' ||
      !entry.gates?.includes('tenant-correlation'))
  ) {
    out.push({ defect: 'CALLBACK_UNAUTHENTICATED', subject: id });
  }
  if (isBootClass(entry) && (!entry.boot_route_kind || !entry.boot_rule)) {
    out.push({ defect: 'BOOT_ROUTE_UNCLASSED', subject: id });
  }
  out.push(...authenticationClassEntryFindings(entry));
  return out;
}

function isBootClass(entry: CatalogueEntry): boolean {
  return (
    entry.boot_route_kind !== undefined ||
    entry.operation_class === 'PUBLIC' ||
    entry.operation_class === 'AUTHENTICATION_BFF' ||
    entry.operation_class === 'PROVIDER_CALLBACK' ||
    entry.operation_class === 'RECONCILIATION_RECOVERY' ||
    entry.operation_class === 'RELEASE_CONTROL'
  );
}

// ------------------------------------------------------- catalogue totality

export interface CompiledBinding {
  /** Exact binding compiled into the artifact (route, job, event, callback). */
  binding: string;
  artifact_member: string;
}

export interface CatalogueVerdict {
  ok: boolean;
  findings: CatalogueFinding[];
  /** Deterministic content digest input (sorted ids); hashing is the caller's. */
  canonical_ids: string[];
}

/**
 * FR-008 / SC-002: build and startup fail closed on a missing, duplicate,
 * unrecognized, cyclic, family-only or wrong-artifact mapping. Totality is
 * over the bindings compiled into the release artifact (ADR-007-A2).
 */
export function validateCatalogue(
  entries: readonly CatalogueEntry[],
  compiled: readonly CompiledBinding[],
  artifactMembers: readonly string[],
): CatalogueVerdict {
  const findings: CatalogueFinding[] = [];
  const byId = new Map<string, CatalogueEntry>();
  const byBinding = new Map<string, CatalogueEntry>();
  for (const entry of entries) {
    findings.push(...validateCatalogueEntry(entry));
    const prior = byId.get(entry.catalogue_operation_id);
    if (prior && prior.binding === entry.binding) {
      findings.push({
        defect: 'DUPLICATE_ID',
        subject: entry.catalogue_operation_id,
      });
    } else if (prior && !sameSemantics(prior, entry)) {
      findings.push({
        defect: 'ALIAS_SEMANTICS_DIFFER',
        subject: entry.catalogue_operation_id,
      });
    } else if (!prior) {
      byId.set(entry.catalogue_operation_id, entry);
    }
    if (byBinding.has(entry.binding)) {
      findings.push({ defect: 'DUPLICATE_BINDING', subject: entry.binding });
    } else {
      byBinding.set(entry.binding, entry);
    }
    if (!artifactMembers.includes(entry.artifact_member)) {
      findings.push({
        defect: 'WRONG_ARTIFACT',
        subject: entry.catalogue_operation_id,
        detail: entry.artifact_member,
      });
    }
  }
  for (const c of compiled) {
    const entry = byBinding.get(c.binding);
    if (!entry)
      findings.push({ defect: 'MISSING_MAPPING', subject: c.binding });
    else if (entry.artifact_member !== c.artifact_member) {
      findings.push({
        defect: 'WRONG_ARTIFACT',
        subject: entry.catalogue_operation_id,
        detail: c.artifact_member,
      });
    }
  }
  const compiledSet = new Set(compiled.map((c) => c.binding));
  for (const entry of entries) {
    if (!compiledSet.has(entry.binding)) {
      findings.push({ defect: 'UNRECOGNIZED_BINDING', subject: entry.binding });
    }
  }
  findings.push(...dependencyFindings(byId));
  return {
    ok: findings.length === 0,
    findings,
    canonical_ids: [...byId.keys()].sort(),
  };
}

/** Aliases: identical authentication, scope, canonical input and effect. */
function sameSemantics(a: CatalogueEntry, b: CatalogueEntry): boolean {
  return (
    a.semantic_digest === b.semantic_digest &&
    a.operation_class === b.operation_class &&
    a.scope_kind === b.scope_kind &&
    a.authentication_class === b.authentication_class &&
    a.effect_class === b.effect_class
  );
}

function dependencyFindings(
  byId: Map<string, CatalogueEntry>,
): CatalogueFinding[] {
  const out: CatalogueFinding[] = [];
  for (const entry of byId.values()) {
    for (const dep of entry.dependencies ?? []) {
      if (!byId.has(dep))
        out.push({
          defect: 'UNKNOWN_DEPENDENCY',
          subject: entry.catalogue_operation_id,
          detail: dep,
        });
    }
  }
  const state = new Map<string, 'visiting' | 'done'>();
  const visit = (id: string, path: string[]): void => {
    if (state.get(id) === 'done') return;
    if (state.get(id) === 'visiting') {
      out.push({
        defect: 'CYCLIC_DEPENDENCY',
        subject: id,
        detail: [...path, id].join(' -> '),
      });
      return;
    }
    state.set(id, 'visiting');
    for (const dep of byId.get(id)?.dependencies ?? []) {
      if (byId.has(dep)) visit(dep, [...path, id]);
    }
    state.set(id, 'done');
  };
  for (const id of [...byId.keys()].sort()) visit(id, []);
  return out;
}

/** FR-012: every boot/meta kind needs at least one explicitly classed entry. */
export function missingBootRouteKinds(
  entries: readonly CatalogueEntry[],
): BootRouteKind[] {
  const present = new Set(
    entries.map((e) => e.boot_route_kind).filter(Boolean),
  );
  return BOOT_ROUTE_KINDS.filter((k) => !present.has(k));
}

// ------------------------------------------------------------ operation gate

export type GateDecision =
  | { allow: true; catalogue_operation_id: string }
  | {
      allow: false;
      code: 'RELEASE.OPERATION.DISABLED' | 'RELEASE.AUTHORITY.UNAVAILABLE';
      reason: GateDenyReason;
    };

export type GateDenyReason =
  | 'UNLISTED_BINDING'
  | 'NOT_ADMITTED'
  | 'TENANT_DISABLED'
  | 'METADATA_MISSING'
  | 'AUTHORITY_UNAVAILABLE';

export interface GateInput {
  binding: string;
  /** Exact-binding index of the signed catalogue; O(1) lookup. */
  catalogue: ReadonlyMap<string, CatalogueEntry>;
  /** Admitted ids from the active manifest; null when the authority is down. */
  admitted: ReadonlySet<string> | null;
  tenant_disabled?: ReadonlySet<string>;
}

/**
 * FR-008 / BP-RELEASE-AC-005: an unlisted invocation inherits nothing from a
 * neighbouring route - lookup is by exact binding only, never by prefix.
 * O-53-4: unadmitted -> 404 RELEASE.OPERATION.DISABLED; authority down -> 503.
 */
export function gateOperation(input: GateInput): GateDecision {
  if (input.admitted === null) {
    return {
      allow: false,
      code: 'RELEASE.AUTHORITY.UNAVAILABLE',
      reason: 'AUTHORITY_UNAVAILABLE',
    };
  }
  const entry = input.catalogue.get(input.binding);
  if (!entry || entry.deny_only === true)
    return {
      allow: false,
      code: 'RELEASE.OPERATION.DISABLED',
      reason: 'UNLISTED_BINDING',
    };
  if (validateCatalogueEntry(entry).length > 0) {
    return {
      allow: false,
      code: 'RELEASE.OPERATION.DISABLED',
      reason: 'METADATA_MISSING',
    };
  }
  if (!input.admitted.has(entry.catalogue_operation_id)) {
    return {
      allow: false,
      code: 'RELEASE.OPERATION.DISABLED',
      reason: 'NOT_ADMITTED',
    };
  }
  if (input.tenant_disabled?.has(entry.catalogue_operation_id)) {
    return {
      allow: false,
      code: 'RELEASE.OPERATION.DISABLED',
      reason: 'TENANT_DISABLED',
    };
  }
  return { allow: true, catalogue_operation_id: entry.catalogue_operation_id };
}

// -------------------------------------------------- effect-time revalidation

export interface EffectTimeFacts {
  entitlement_valid: boolean;
  relationship_valid: boolean;
  profile_valid: boolean;
  provider_gate_open: boolean;
  /** An effect (e.g. a payment) was already initiated before revocation. */
  effect_initiated: boolean;
}

export type EffectTimeVerdict =
  | { decision: 'PROCEED' }
  | { decision: 'DENY_BEFORE_EFFECT'; failed: RevalidationKind[] }
  | { decision: 'RECONCILE_ONLY'; failed: RevalidationKind[] };

/**
 * FR-009 / BP-BLUEPRINT-0385 and 0386: a revocation after queueing denies the
 * delayed operation before its effect; only the explicit least-privilege
 * reconciliation class may resolve an already-initiated effect.
 */
export function revalidateAtEffectTime(
  entry: CatalogueEntry,
  facts: EffectTimeFacts,
): EffectTimeVerdict {
  const checks: Record<RevalidationKind, boolean> = {
    ENTITLEMENT: facts.entitlement_valid,
    RELATIONSHIP: facts.relationship_valid,
    PROFILE: facts.profile_valid,
    PROVIDER_GATE: facts.provider_gate_open,
  };
  const declared = entry.effect_time_revalidation ?? [];
  if (declared.length === 0) {
    return {
      decision: 'DENY_BEFORE_EFFECT',
      failed: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE', 'PROVIDER_GATE'],
    };
  }
  const failed = declared.filter((k) => !checks[k]);
  if (failed.length === 0) return { decision: 'PROCEED' };
  if (
    facts.effect_initiated &&
    entry.operation_class === 'RECONCILIATION_RECOVERY'
  ) {
    return { decision: 'RECONCILE_ONLY', failed };
  }
  return { decision: 'DENY_BEFORE_EFFECT', failed };
}

/** Build the exact-binding index used by the gate. Duplicates are refused. */
export function indexCatalogue(
  entries: readonly CatalogueEntry[],
): Map<string, CatalogueEntry> {
  const index = new Map<string, CatalogueEntry>();
  for (const entry of entries) {
    if (index.has(entry.binding)) {
      throw new Error(`catalogue binding duplicated: ${entry.binding}`);
    }
    index.set(entry.binding, entry);
  }
  return index;
}

// ------------------------------------------------- provider callbacks (0141)

export interface CallbackFacts {
  provider_signature_valid: boolean;
  /** The merchant/account in the callback correlates to exactly one tenant. */
  tenant_correlated: boolean;
  /** The provider event id was already recorded (replay). */
  event_already_recorded: boolean;
}

/**
 * BP-BLUEPRINT-0141-R02: a PUBLIC-class provider callback still needs provider
 * authentication, tenant correlation and idempotency; a replay returns the
 * recorded outcome and applies nothing.
 */
export function callbackVerdict(
  f: CallbackFacts,
): 'APPLY' | 'REPLAY_NO_EFFECT' | 'DENY' {
  if (!f.provider_signature_valid || !f.tenant_correlated) return 'DENY';
  return f.event_already_recorded ? 'REPLAY_NO_EFFECT' : 'APPLY';
}

// ------------------------------------------ generated operation lists (0321)

/**
 * BP-BLUEPRINT-0321 / 0356: the SDK, app, search and deep-link operation lists
 * contain only catalogued AND admitted ids; a documentation row, parent label
 * or unsupported country's operation never appears.
 */
export function supportedOperationList(
  entries: readonly CatalogueEntry[],
  admitted: ReadonlySet<string> | null,
): string[] {
  if (admitted === null) return [];
  return [
    ...new Set(
      entries
        .filter((e) => e.deny_only !== true)
        .map((e) => e.catalogue_operation_id),
    ),
  ]
    .filter((id) => admitted.has(id))
    .sort();
}
