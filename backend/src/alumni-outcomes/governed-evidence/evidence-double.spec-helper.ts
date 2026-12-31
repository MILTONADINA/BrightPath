import { prismaClientDouble } from '../../common/testing/prisma-double.spec-helper';
import { GovernedAlumniEvidenceService } from './governed-alumni-evidence.service';

export type VersionInForce = Awaited<
  ReturnType<GovernedAlumniEvidenceService['readInForce']>
>;

/**
 * A real governed reader over an empty client, every binding refusing. A spec
 * spies on the read it stands in for, so the compiler checks the answer.
 */
export function unboundEvidence(): GovernedAlumniEvidenceService {
  return new GovernedAlumniEvidenceService(prismaClientDouble({}));
}

/** One published version as `readInForce` answers it. */
export function versionInForce(
  over: Partial<VersionInForce> = {},
): VersionInForce {
  return {
    version_id: 'version-1',
    submission_id: 'submission-1',
    version: 1,
    supersedes_version_id: null,
    policy_version_ref: 'policy-1',
    as_of: new Date('2026-01-01T00:00:00Z'),
    expires_at: new Date('2099-01-01T00:00:00Z'),
    state: 'AVAILABLE',
    data: null,
    ...over,
  };
}
