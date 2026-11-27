/**
 * BPA-TYPED-OFFLINE D3 - release-manifest trust boundary (FR-004, FR-005,
 * FR-006; US-39.2).
 *
 * Pure verdict functions over a release/profile manifest. No Prisma, no Nest,
 * no clock (callers pass `now`) and no key material: signature verification is
 * an injected function so the trusted key-registry reader stays inside the
 * TCB (release-tcb.helper.ts). ADR-007 is PROPOSED: only isolated TEST
 * identities can pass; a PRODUCTION identity is refused until the accepted
 * ADR, the owner decisions, key custody, deployment selector and activation
 * receipt exist (FR-004). Nothing here activates anything.
 */

import { releaseManifestSchemaViolations } from '../release-control/schemas/release-control-schemas';

// ----------------------------------------------------------- machine schema

/** FR-004: machine schema version of the manifest wire shape. */
export const RELEASE_MANIFEST_SCHEMA_VERSION = 'bp.release-manifest/v0-test';

/** Required top-level fields of the manifest machine schema (FR-004). */
export const RELEASE_MANIFEST_REQUIRED_FIELDS = [
  'schema_version',
  'manifest_id',
  'generation',
  'environment',
  'tenant_ids',
  'artifact_digest',
  'catalogue_digest',
  'requirements',
  'activate_operation_ids',
  'profile',
  'effective_from',
  'effective_to',
  'authority',
  'signatures',
] as const;

/** FR-006: owner bindings a profile MUST carry before it can activate. */
export const PROFILE_BINDINGS = [
  'jurisdiction',
  'institution',
  'locale',
  'device',
  'identity',
  'provider',
  'journey_owner',
  'data_owner',
] as const;
export type ProfileBinding = (typeof PROFILE_BINDINGS)[number];

export interface ManifestEvidence {
  ref: string;
  observed_at: string;
  expires_at: string;
}

export interface ManifestRequirement {
  requirement_id: string;
  operation_ids: readonly string[];
  dependencies: readonly string[];
  evidence: readonly ManifestEvidence[];
}

export interface ManifestSignature {
  key_id: string;
  signature: string;
}

export interface ReleaseManifest {
  schema_version: string;
  manifest_id: string;
  generation: number;
  environment: string;
  tenant_ids: readonly string[];
  artifact_digest: string;
  catalogue_digest: string;
  config_digest?: string;
  requirements: readonly ManifestRequirement[];
  activate_operation_ids: readonly string[];
  profile: Partial<Record<ProfileBinding, string>>;
  effective_from: string;
  effective_to: string;
  authority: { authority_id: string; expires_at: string };
  signatures: readonly ManifestSignature[];
  /** FR-006: a manifest MUST NOT choose these; their presence is a defect. */
  trusted_root?: unknown;
  bootstrap_exceptions?: unknown;
}

export interface RegistryKey {
  key_id: string;
  identity_class: 'TEST_ISOLATED' | 'PRODUCTION';
  revoked: boolean;
}

export interface ManifestContext {
  now: Date;
  expected_artifact_digest: string;
  expected_catalogue_digest: string;
  expected_config_digest?: string;
  expected_environment: string;
  /** Tenant the activation is for; must be listed by the manifest. */
  expected_tenant_id: string;
  required_requirement_ids: readonly string[];
  catalogue_ids: ReadonlySet<string>;
  keys: ReadonlyMap<string, RegistryKey>;
  revoked_authorities: ReadonlySet<string>;
  quorum: number;
  current_generation: number;
  seen_manifest_ids: ReadonlySet<string>;
  audit_receipt_retainable: boolean;
  /** Accepted ADR + owner receipts; false while ADR-007 is Proposed. */
  production_admission_accepted: boolean;
  verify: (keyId: string, signature: string, canonical: string) => boolean;
}

export type ManifestRefusal =
  | 'SCHEMA_INVALID'
  /** FR-004: the manifest fails the release-manifest machine schema. */
  | 'MACHINE_SCHEMA_VIOLATION'
  | 'MISSING_REQUIREMENT'
  | 'DUPLICATE_REQUIREMENT'
  | 'UNKNOWN_DEPENDENCY'
  | 'UNKNOWN_OPERATION'
  | 'STALE_EVIDENCE'
  | 'STALE_CONFIGURATION'
  | 'WRONG_ARTIFACT'
  | 'WRONG_ENVIRONMENT'
  | 'WRONG_TENANT'
  | 'EXPIRED_AUTHORITY'
  | 'REVOKED_AUTHORITY'
  | 'OUTSIDE_EFFECTIVE_WINDOW'
  | 'UNKNOWN_KEY'
  | 'BAD_SIGNATURE'
  | 'INSUFFICIENT_QUORUM'
  | 'DOWNGRADE'
  | 'REPLAY'
  | 'PARTIAL_ACTIVATION'
  | 'AUDIT_RECEIPT_UNRETAINABLE'
  | 'SELF_CHOSEN_ROOT'
  | 'SELF_CHOSEN_BOOTSTRAP_EXCEPTION'
  | 'PROFILE_BINDING_MISSING'
  | 'PRODUCTION_IDENTITY_NOT_ACCEPTED';

export interface ManifestVerdict {
  ok: boolean;
  refusals: { reason: ManifestRefusal; subject?: string }[];
}

// ----------------------------------------------------------- canonical form

/** Deterministic canonical bytes (sorted keys) over everything but signatures. */
export function canonicalManifest(manifest: ReleaseManifest): string {
  const { signatures: _signatures, ...rest } = manifest;
  return stableStringify(rest);
}

export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    return `{${Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

// ---------------------------------------------------------------- validator

type Push = (reason: ManifestRefusal, subject?: string) => void;

/**
 * FR-005 / BP-RELEASE-AC-003: every listed defect is refused with its own
 * typed reason. The verdict lists all refusals; ok only when none.
 */
export function validateManifest(
  manifest: ReleaseManifest,
  ctx: ManifestContext,
): ManifestVerdict {
  const refusals: ManifestVerdict['refusals'] = [];
  const push: Push = (reason, subject) => refusals.push({ reason, subject });
  for (const field of RELEASE_MANIFEST_REQUIRED_FIELDS) {
    if ((manifest as unknown as Record<string, unknown>)[field] === undefined)
      push('SCHEMA_INVALID', field);
  }
  if (refusals.length > 0) return { ok: false, refusals };
  // FR-004: structure is checked against the machine schema before any
  // semantic check reads it; a malformed manifest stops here with its own
  // typed reason (subject = JSON pointer and failing keyword).
  for (const v of releaseManifestSchemaViolations(manifest))
    push('MACHINE_SCHEMA_VIOLATION', `${v.path || '/'}:${v.keyword}`);
  if (refusals.length > 0) return { ok: false, refusals };
  if (manifest.schema_version !== RELEASE_MANIFEST_SCHEMA_VERSION)
    push('SCHEMA_INVALID', 'schema_version');
  checkSelfChosenTrust(manifest, push);
  checkProfileBindings(manifest, push);
  checkRequirements(manifest, ctx, push);
  checkBinding(manifest, ctx, push);
  checkAuthorityAndWindow(manifest, ctx, push);
  checkSignatures(manifest, ctx, push);
  checkMonotonic(manifest, ctx, push);
  if (!ctx.audit_receipt_retainable) push('AUDIT_RECEIPT_UNRETAINABLE');
  return { ok: refusals.length === 0, refusals };
}

function checkSelfChosenTrust(m: ReleaseManifest, push: Push): void {
  if (m.trusted_root !== undefined) push('SELF_CHOSEN_ROOT');
  if (m.bootstrap_exceptions !== undefined)
    push('SELF_CHOSEN_BOOTSTRAP_EXCEPTION');
}

/** FR-006 / BP-BLUEPRINT-0334-R01-AC-001. */
export function missingProfileBindings(
  m: Pick<ReleaseManifest, 'profile'>,
): ProfileBinding[] {
  return PROFILE_BINDINGS.filter((b) => {
    const v = m.profile?.[b];
    return typeof v !== 'string' || v.trim().length === 0;
  });
}

function checkProfileBindings(m: ReleaseManifest, push: Push): void {
  for (const b of missingProfileBindings(m)) push('PROFILE_BINDING_MISSING', b);
}

function checkRequirements(
  m: ReleaseManifest,
  ctx: ManifestContext,
  push: Push,
): void {
  const seen = new Set<string>();
  const declaredOps = new Set<string>();
  for (const r of m.requirements) {
    if (seen.has(r.requirement_id))
      push('DUPLICATE_REQUIREMENT', r.requirement_id);
    seen.add(r.requirement_id);
    for (const op of r.operation_ids) {
      declaredOps.add(op);
      if (!ctx.catalogue_ids.has(op)) push('UNKNOWN_OPERATION', op);
    }
    for (const ev of r.evidence) {
      if (Date.parse(ev.expires_at) <= ctx.now.getTime())
        push('STALE_EVIDENCE', ev.ref);
    }
  }
  for (const r of m.requirements) {
    for (const dep of r.dependencies)
      if (!seen.has(dep)) push('UNKNOWN_DEPENDENCY', dep);
  }
  for (const id of ctx.required_requirement_ids)
    if (!seen.has(id)) push('MISSING_REQUIREMENT', id);
  const activate = new Set(m.activate_operation_ids);
  const partial =
    activate.size !== declaredOps.size ||
    [...declaredOps].some((op) => !activate.has(op));
  if (partial) push('PARTIAL_ACTIVATION');
}

function checkBinding(
  m: ReleaseManifest,
  ctx: ManifestContext,
  push: Push,
): void {
  if (m.artifact_digest !== ctx.expected_artifact_digest)
    push('WRONG_ARTIFACT', 'artifact_digest');
  if (m.catalogue_digest !== ctx.expected_catalogue_digest)
    push('WRONG_ARTIFACT', 'catalogue_digest');
  if (
    ctx.expected_config_digest !== undefined &&
    m.config_digest !== ctx.expected_config_digest
  ) {
    push('STALE_CONFIGURATION');
  }
  if (m.environment !== ctx.expected_environment) push('WRONG_ENVIRONMENT');
  if (!m.tenant_ids.includes(ctx.expected_tenant_id)) push('WRONG_TENANT');
}

function checkAuthorityAndWindow(
  m: ReleaseManifest,
  ctx: ManifestContext,
  push: Push,
): void {
  const now = ctx.now.getTime();
  if (ctx.revoked_authorities.has(m.authority.authority_id))
    push('REVOKED_AUTHORITY');
  if (!(Date.parse(m.authority.expires_at) > now)) push('EXPIRED_AUTHORITY');
  const from = Date.parse(m.effective_from);
  const to = Date.parse(m.effective_to);
  if (!(from <= now && now < to)) push('OUTSIDE_EFFECTIVE_WINDOW');
}

function checkSignatures(
  m: ReleaseManifest,
  ctx: ManifestContext,
  push: Push,
): void {
  const canonical = canonicalManifest(m);
  const valid = new Set<string>();
  for (const sig of m.signatures) {
    const key = ctx.keys.get(sig.key_id);
    if (!key || key.revoked) {
      push('UNKNOWN_KEY', sig.key_id);
      continue;
    }
    if (
      key.identity_class === 'PRODUCTION' &&
      !ctx.production_admission_accepted
    ) {
      push('PRODUCTION_IDENTITY_NOT_ACCEPTED', sig.key_id);
      continue;
    }
    if (!ctx.verify(sig.key_id, sig.signature, canonical)) {
      push('BAD_SIGNATURE', sig.key_id);
      continue;
    }
    valid.add(sig.key_id);
  }
  if (valid.size < Math.max(1, ctx.quorum)) push('INSUFFICIENT_QUORUM');
}

function checkMonotonic(
  m: ReleaseManifest,
  ctx: ManifestContext,
  push: Push,
): void {
  if (ctx.seen_manifest_ids.has(m.manifest_id)) push('REPLAY');
  if (!(
    Number.isInteger(m.generation) && m.generation > ctx.current_generation
  ))
    push('DOWNGRADE');
}

// ------------------------------------------------- lost-response reconcile

export interface CommittedActivationState {
  generation: number;
  manifest_id: string | null;
  /** intent_id -> digest of the request that committed under that intent. */
  committed_intents: ReadonlyMap<
    string,
    { request_digest: string; generation: number; manifest_id: string }
  >;
}

export interface ActivationRequest {
  intent_id: string;
  request_digest: string;
  manifest_id: string;
  target_generation: number;
  expected_prior_generation: number;
}

export type ActivationReconcile =
  | { outcome: 'APPLY' }
  | { outcome: 'ALREADY_COMMITTED'; generation: number; manifest_id: string }
  | { outcome: 'INTENT_CONFLICT' }
  | { outcome: 'STALE_PRIOR'; generation: number; manifest_id: string | null };

/**
 * FR-005: a retry after a lost response reconciles to exactly the committed
 * prior or new state; a transition is never applied twice (ZERO_OR_ONE).
 */
export function reconcileActivation(
  state: CommittedActivationState,
  req: ActivationRequest,
): ActivationReconcile {
  const prior = state.committed_intents.get(req.intent_id);
  if (prior) {
    if (prior.request_digest !== req.request_digest)
      return { outcome: 'INTENT_CONFLICT' };
    return {
      outcome: 'ALREADY_COMMITTED',
      generation: prior.generation,
      manifest_id: prior.manifest_id,
    };
  }
  if (
    state.generation !== req.expected_prior_generation ||
    req.target_generation <= state.generation
  ) {
    return {
      outcome: 'STALE_PRIOR',
      generation: state.generation,
      manifest_id: state.manifest_id,
    };
  }
  return { outcome: 'APPLY' };
}
