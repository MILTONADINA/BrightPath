/**
 * Review F3 (INV-AUTHZ-043): a stored manifest serves only while it is still
 * trusted by THIS boot. Database rows are not trusted on their own: a row
 * serves only when it was admitted under the current boot policy digest, it
 * binds the artifact this process is running, and its stored bytes still
 * verify (digest + quorum) under the current policy's keys. A rotated policy
 * or key, a row admitted for another artifact, or altered bytes stop serving.
 */
import { storedProfileStillTrusted } from './manifest-admission.helper';
import type { BootPolicy, SelectableManifest } from './release-authority.types';
import { deploymentTargetKey } from './release-authority.types';
import { canonicalJson } from './release-authority-canonical.helper';

export interface BootTrust {
  policy: BootPolicy;
  policy_digest: string;
  /** Digest of the artifact manifest admitted for the running build. */
  artifact_manifest_digest: string;
}

export function trustedSelectable(
  manifests: readonly SelectableManifest[],
  trust: BootTrust,
): SelectableManifest[] {
  const trusted: SelectableManifest[] = [];
  for (const m of manifests) {
    if (m.policy_digest !== trust.policy_digest) continue;
    if (m.artifact_manifest_digest !== trust.artifact_manifest_digest) continue;
    const body = storedProfileStillTrusted(
      m.manifest_bytes,
      m.manifest_digest,
      trust.policy,
    );
    if (
      !body ||
      body.artifact_manifest_digest !== trust.artifact_manifest_digest
    )
      continue;
    if (
      deploymentTargetKey(body.target) !== m.target_key ||
      canonicalJson(body.cohort) !== canonicalJson(m.cohort) ||
      body.sequence !== m.sequence
    )
      continue;
    // ADR-007 section 6 (T1): a PUBLICATION scope's value is the target key.
    if (
      body.scope.kind === 'PUBLICATION' &&
      body.scope.publication_id !== m.target_key
    )
      continue;
    // Authority comes from the verified signed bytes, not from mutable columns.
    trusted.push({
      ...m,
      effective_from: new Date(
        Math.max(m.effective_from.getTime(), Date.parse(body.effective_from)),
      ),
      effective_to: new Date(
        Math.min(m.effective_to.getTime(), Date.parse(body.effective_to)),
      ),
      enabled_operations: [...body.enabled_operations],
      scope_kind: body.scope.kind,
      stream_bounds: { ...body.stream_bounds },
    });
  }
  return trusted;
}
