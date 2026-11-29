import {
  canonicalJson,
  closedShapeFindings,
  isDigest,
  isIdentifier,
  isPlainObject,
  isStringArray,
} from './release-authority-canonical.helper';
import type {
  ProfileAdmissionContract,
  ProfileManifestBody,
} from './release-authority.types';
import {
  PRE_PRINCIPAL_RESPONSE_ACCEPTANCE,
  prePrincipalResponseProven,
} from './pre-principal-response-evidence.helper';

export const PROFILE_DECLARATION_SHAPES = {
  surface_channel: ['surface', 'channel'],
  binding: [
    'catalogue_operation_id',
    'requirement_id',
    'acceptance_id',
    'evidence_digest',
  ],
  compatibility: [
    'versions',
    'effective_from',
    'effective_to',
    'coexistence_evidence_digest',
  ],
  versions: ['portal', 'pwa', 'native', 'api', 'sdk', 'database', 'manifest'],
  scope: {
    PUBLICATION: ['kind', 'publication_id'],
    TENANT: ['kind', 'tenant_id'],
    SCHOOL: ['kind', 'tenant_id', 'leaf_school_id'],
  },
} as const;

/** Closed nested wire schemas, also used before trusting stored profile bytes. */
export function profileDeclarationFindings(
  b: Record<string, unknown>,
): string[] {
  const f: string[] = [];
  const channel = b.surface_channel;
  // ADR-007 section 4 requires "atomic requirement, acceptance and evidence
  // bindings". It defines no approved N/A rule protocol. Strict reading:
  // a claimed rule/approval cannot waive a criterion in this schema version.
  if (Array.isArray(b.evidence_bindings)) {
    for (const binding of b.evidence_bindings) {
      if (
        isPlainObject(binding) &&
        (binding.disposition === 'N/A' ||
          binding.disposition === 'NOT_APPLICABLE' ||
          binding.evidence_digest === 'N/A')
      )
        f.push('NA_RULE_NOT_APPROVED');
    }
  }
  if (
    !isPlainObject(channel) ||
    closedShapeFindings(
      channel,
      PROFILE_DECLARATION_SHAPES.surface_channel,
      'surface_channel',
    ).length ||
    typeof channel.surface !== 'string' ||
    !['PORTAL', 'PWA', 'NATIVE', 'API', 'MARKETING'].includes(
      channel.surface,
    ) ||
    !isIdentifier(channel.channel)
  )
    f.push('SURFACE_CHANNEL_INVALID');
  const s = b.scope;
  const keys = isPlainObject(s)
    ? s.kind === 'PUBLICATION'
      ? PROFILE_DECLARATION_SHAPES.scope.PUBLICATION
      : s.kind === 'TENANT'
        ? PROFILE_DECLARATION_SHAPES.scope.TENANT
        : s.kind === 'SCHOOL'
          ? PROFILE_DECLARATION_SHAPES.scope.SCHOOL
          : null
    : null;
  if (
    !keys ||
    !isPlainObject(s) ||
    closedShapeFindings(s, keys, 'scope').length ||
    keys.some((k) => !isIdentifier(s[k]))
  )
    f.push('TAGGED_SCOPE_INVALID');
  const c = b.compatibility;
  if (
    !isPlainObject(c) ||
    closedShapeFindings(
      c,
      PROFILE_DECLARATION_SHAPES.compatibility,
      'compatibility',
    ).length ||
    !isPlainObject(c.versions) ||
    closedShapeFindings(
      c.versions,
      PROFILE_DECLARATION_SHAPES.versions,
      'versions',
    ).length ||
    Object.values(c.versions).some(
      (v) =>
        !isStringArray(v) ||
        v.length === 0 ||
        new Set(v).size !== v.length ||
        v.some((x) => !isIdentifier(x)),
    ) ||
    typeof c.effective_from !== 'string' ||
    typeof c.effective_to !== 'string' ||
    !isDigest(c.coexistence_evidence_digest)
  )
    f.push('COMPATIBILITY_INVALID');
  if (
    !Array.isArray(b.evidence_bindings) ||
    b.evidence_bindings.length === 0 ||
    b.evidence_bindings.some(
      (binding) =>
        !isPlainObject(binding) ||
        closedShapeFindings(
          binding,
          PROFILE_DECLARATION_SHAPES.binding,
          'binding',
        ).length ||
        typeof binding.catalogue_operation_id !== 'string' ||
        !isIdentifier(binding.requirement_id) ||
        !isIdentifier(binding.acceptance_id) ||
        !isDigest(binding.evidence_digest),
    )
  )
    f.push('REQUIREMENT_EVIDENCE_INVALID');
  return f;
}

function covers(
  from: string,
  to: string,
  b: ProfileManifestBody,
  now: Date,
): boolean {
  const start = Date.parse(from);
  const end = Date.parse(to);
  return (
    Number.isFinite(start) &&
    Number.isFinite(end) &&
    start < end &&
    start <= now.getTime() &&
    now.getTime() < end &&
    start <= Date.parse(b.effective_from) &&
    end >= Date.parse(b.effective_to)
  );
}

/**
 * ADR-007 sections 4/6/10, AC-004/011. No self-attested evidence or N/A.
 * `baselinePublication` is the `PUBLICATION` set of the cohort candidate's
 * resolved baseline (empty otherwise): section 6 has a cohort manifest's
 * enabled set contain it, so a cohort may list exactly those `PUBLICATION`
 * operations outside its own scope kind, and no other.
 */
export function profileEvidenceFindings(
  b: ProfileManifestBody,
  contract: ProfileAdmissionContract | undefined,
  catalogueDigest: string,
  now: Date,
  baselinePublication: ReadonlySet<string> = new Set(),
): string[] {
  if (!contract) return ['PROFILE_ADMISSION_CONTRACT_MISSING'];
  const f: string[] = [];
  if (
    b.evidence_bindings.some(
      (binding) => binding.acceptance_id === PRE_PRINCIPAL_RESPONSE_ACCEPTANCE,
    ) &&
    !prePrincipalResponseProven(b, contract, now)
  )
    f.push('PRE_PRINCIPAL_RESPONSE_EVIDENCE_INVALID');
  if (
    contract.artifact_manifest_digest !== b.artifact_manifest_digest ||
    contract.catalogue_digest !== catalogueDigest
  )
    f.push('PROFILE_CONTRACT_BINDING_MISMATCH');
  if (canonicalJson(b.scope) !== canonicalJson(contract.scope))
    f.push('TAGGED_SCOPE_MISMATCH');
  if (
    canonicalJson(b.surface_channel) !== canonicalJson(contract.surface_channel)
  )
    f.push('SURFACE_CHANNEL_MISMATCH');
  for (const op of b.enabled_operations) {
    const kind = contract.operation_scope_kinds[op];
    const contained =
      b.cohort !== null &&
      kind === 'PUBLICATION' &&
      baselinePublication.has(op);
    if (kind !== b.scope.kind && !contained)
      f.push(`OPERATION_SCOPE_MISMATCH:${op}`);
    const required = contract.bindings.filter(
      (binding) => binding.catalogue_operation_id === op,
    );
    if (required.length === 0) f.push(`REQUIREMENT_EVIDENCE_MISSING:${op}`);
    for (const binding of required) {
      if (
        !b.evidence_bindings.some(
          (v) => canonicalJson(v) === canonicalJson(binding),
        )
      )
        f.push(`REQUIREMENT_EVIDENCE_MISSING:${op}`);
    }
  }
  const seen = new Set<string>();
  for (const binding of b.evidence_bindings) {
    const key = canonicalJson(binding);
    if (seen.has(key)) f.push('REQUIREMENT_EVIDENCE_DUPLICATE');
    seen.add(key);
    if (
      !b.enabled_operations.includes(binding.catalogue_operation_id) ||
      !contract.bindings.some((v) => canonicalJson(v) === key)
    )
      f.push('REQUIREMENT_EVIDENCE_UNRECOGNIZED');
  }
  if (canonicalJson(b.compatibility) !== canonicalJson(contract.compatibility))
    f.push('COMPATIBILITY_MISMATCH');
  if (
    !covers(
      b.compatibility.effective_from,
      b.compatibility.effective_to,
      b,
      now,
    )
  )
    f.push('COMPATIBILITY_WINDOW_INVALID');
  const digests = new Set([
    ...b.evidence_bindings.map((binding) => binding.evidence_digest),
    b.compatibility.coexistence_evidence_digest,
  ]);
  if (
    b.evidence_digests.length !== digests.size ||
    b.evidence_digests.some((digest) => !digests.has(digest))
  )
    f.push('EVIDENCE_BINDING_DIGESTS_MISMATCH');
  for (const digest of digests) {
    const evidence = contract.evidence[digest];
    if (!evidence) f.push(`EVIDENCE_UNRECOGNIZED:${digest}`);
    else if (!covers(evidence.effective_from, evidence.effective_to, b, now))
      f.push(`EVIDENCE_STALE:${digest}`);
  }
  return f;
}
