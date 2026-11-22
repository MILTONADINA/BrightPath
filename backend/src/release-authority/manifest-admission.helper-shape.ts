import { isPlainObject, isStringArray } from './release-authority-canonical.helper';
import type { DeploymentTarget, ProfileManifestBody } from './release-authority.types';

function isTarget(value: unknown): value is DeploymentTarget {
  if (!isPlainObject(value) || typeof value.environment !== 'string') return false;
  return (value.kind === 'VERCEL' && typeof value.project_id === 'string') ||
    (value.kind === 'SELF_HOSTED' && typeof value.instance_id === 'string');
}

/** Validate every nested wire type before admission or stored-profile use. */
export function isProfileManifestBody(value: unknown): value is ProfileManifestBody {
  if (!isPlainObject(value)) return false;
  return ['schema', 'profile_manifest_id', 'artifact_manifest_digest',
    'effective_from', 'effective_to', 'recovery_id'].every(
    (key) => typeof value[key] === 'string',
  ) && (value.predecessor_digest === null || typeof value.predecessor_digest === 'string') &&
    typeof value.sequence === 'number' && isTarget(value.target) &&
    (value.cohort === null || (isPlainObject(value.cohort) &&
      typeof value.cohort.cohort_id === 'string' && typeof value.cohort.revision === 'number')) &&
    isStringArray(value.enabled_operations) && isStringArray(value.evidence_digests) &&
    isStringArray(value.abort_signals) && isPlainObject(value.dependencies) &&
    Object.values(value.dependencies).every(isStringArray) &&
    isPlainObject(value.stream_bounds) && Object.values(value.stream_bounds).every(
      (bound) => isPlainObject(bound) && typeof bound.max_bytes === 'number' &&
        typeof bound.chunk_bytes === 'number',
    );
}
