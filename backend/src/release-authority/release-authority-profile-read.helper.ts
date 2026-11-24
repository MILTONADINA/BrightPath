/**
 * ADR-007 (Proposed) read-only projection of the profiles the operation gate
 * would select for one tenant. Pure pieces only; the durable read lives in
 * ReleaseAuthorityProfileReader. Nothing here admits, stages or enables an
 * operation: it reports what verified, selected profile bytes already admit.
 */
import { storedProfileStillTrusted } from './manifest-admission.helper';
import { canonicalJson } from './release-authority-canonical.helper';
import type { ReleaseAuthorityBootSource } from './release-authority-gate.helper';
import type { BootTrust } from './release-authority-trust.helper';
import type {
  ProfileManifestBody,
  SelectableManifest,
  TaggedProfileScope,
} from './release-authority.types';

/** One selected, verified profile of the tenant. */
export interface AdmittedProfileView {
  scope: Exclude<TaggedProfileScope, { kind: 'PUBLICATION' }>;
  /** The profile's signed surface_channel.surface, verbatim. */
  surface: string;
  /**
   * Requirement ids the signed bytes bind (evidence_bindings) to an operation
   * that the same bytes enable AND the installed build catalogue contains.
   */
  requirements: readonly string[];
}

export type AdmittedProfilesRead =
  { ok: false; reason: string } | { ok: true; profiles: AdmittedProfileView[] };

/** A boot source carries a complete installation only after AC-012 recorded it. */
export function isInstalledBootSource(
  boot: ReleaseAuthorityBootSource,
): boolean {
  return (
    boot.policy_bytes !== null &&
    boot.anchor_digest !== null &&
    boot.observation !== null &&
    boot.catalogue !== null &&
    boot.target !== null &&
    boot.artifact_manifest_digest !== null
  );
}

export interface ScopedCandidates {
  scope: AdmittedProfileView['scope'];
  surface: string;
  manifests: SelectableManifest[];
}

/**
 * Trusted manifests of this tenant grouped by exact (scope, surface_channel),
 * mirroring the gate, which filters scope BEFORE selecting so unrelated
 * profiles neither overlap nor provide a fallback.
 */
export function tenantCandidates(
  trusted: readonly SelectableManifest[],
  trust: BootTrust,
  tenantId: string,
): ScopedCandidates[] {
  const groups = new Map<string, ScopedCandidates>();
  for (const manifest of trusted) {
    const body = verifiedBody(manifest, trust);
    if (!body || body.scope.kind === 'PUBLICATION') continue;
    if (body.scope.tenant_id !== tenantId) continue;
    const key = canonicalJson({ s: body.scope, c: body.surface_channel });
    const group = groups.get(key) ?? {
      scope: body.scope,
      surface: body.surface_channel.surface,
      manifests: [],
    };
    group.manifests.push(manifest);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/**
 * Trusted manifests of one deployment grouped by exact (scope, surface_channel)
 * across EVERY tenant and school scope, for a reader that carries no tenant.
 * PUBLICATION scope is skipped exactly as tenantCandidates skips it: it has no
 * cohort context to select under.
 */
export function installedCandidates(
  trusted: readonly SelectableManifest[],
  trust: BootTrust,
): ScopedCandidates[] {
  const groups = new Map<string, ScopedCandidates>();
  for (const manifest of trusted) {
    const body = verifiedBody(manifest, trust);
    if (!body || body.scope.kind === 'PUBLICATION') continue;
    const key = canonicalJson({ s: body.scope, c: body.surface_channel });
    const group = groups.get(key) ?? {
      scope: body.scope,
      surface: body.surface_channel.surface,
      manifests: [],
    };
    group.manifests.push(manifest);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** Requirement ids admitted by one selected manifest (from its verified bytes). */
export function admittedRequirements(
  manifest: SelectableManifest,
  trust: BootTrust,
  catalogueIds: ReadonlySet<string>,
): string[] {
  const body = verifiedBody(manifest, trust);
  if (!body) return [];
  const enabled = new Set(body.enabled_operations);
  const out = new Set<string>();
  for (const binding of body.evidence_bindings) {
    const op = binding.catalogue_operation_id;
    if (enabled.has(op) && catalogueIds.has(op))
      out.add(binding.requirement_id);
  }
  return [...out].sort();
}

function verifiedBody(
  manifest: SelectableManifest,
  trust: BootTrust,
): ProfileManifestBody | null {
  const body = storedProfileStillTrusted(
    manifest.manifest_bytes,
    manifest.manifest_digest,
    trust.policy,
  );
  return body &&
    body.artifact_manifest_digest === trust.artifact_manifest_digest
    ? body
    : null;
}
