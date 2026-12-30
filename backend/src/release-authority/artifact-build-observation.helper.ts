import {
  isDigest,
  isIdentifier,
  isPlainObject,
} from './release-authority-canonical.helper';
import type { ArtifactManifestBody } from './release-authority.types';

/**
 * RELEASE-AUTH-AC-011 / ADR-007 section 3: "the complete immutable deployable
 * set" means equality, not a subset. Observation must come from the trusted
 * build probe, not from the signed candidate (a signature is not provenance).
 */
export function artifactBuildFindings(
  body: ArtifactManifestBody,
  observation: unknown,
): string[] {
  if (observation === undefined || observation === null)
    return ['ARTIFACT_BUILD_OBSERVATION_MISSING'];
  if (
    !isPlainObject(observation) ||
    !isDigest(observation.provenance_digest) ||
    !Array.isArray(observation.members) ||
    observation.members.length === 0
  )
    return ['ARTIFACT_BUILD_OBSERVATION_INVALID'];

  const observed = new Map<string, string>();
  for (const member of observation.members) {
    if (
      !isPlainObject(member) ||
      !isIdentifier(member.kind) ||
      !isDigest(member.digest) ||
      observed.has(member.kind)
    )
      return ['ARTIFACT_BUILD_OBSERVATION_INVALID'];
    observed.set(member.kind, member.digest);
  }

  const findings: string[] = [];
  if (body.provenance_digest !== observation.provenance_digest)
    findings.push('PROVENANCE_DIGEST_MISMATCH');
  for (const member of body.members) {
    if (!observed.has(member.kind))
      findings.push(`ARTIFACT_MEMBER_NOT_OBSERVED:${member.kind}`);
    else if (observed.get(member.kind) !== member.digest)
      findings.push(`ARTIFACT_MEMBER_DIGEST_MISMATCH:${member.kind}`);
  }
  const declared = new Set(body.members.map((member) => member.kind));
  for (const kind of observed.keys()) {
    if (!declared.has(kind)) findings.push(`ARTIFACT_MEMBER_MISSING:${kind}`);
  }
  return findings;
}
