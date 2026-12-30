import type {
  ReleaseArtifactDescriptor,
  ReleaseProfileEnvelope,
} from './release-recovery.types';
import { planStagedRecovery } from './staged-recovery.helper';

const artifact: ReleaseArtifactDescriptor = {
  artifact_digest: 'sha256:artifact-a',
  catalogue_digest: 'sha256:catalogue-a',
  catalogue_operation_ids: ['op.a', 'op.b'],
  supported_profile_schema_versions: { min: 1, max: 2 },
};
const profile = (
  over: Partial<ReleaseProfileEnvelope> = {},
): ReleaseProfileEnvelope => ({
  profile_id: 'profile-1',
  sequence: 5,
  profile_schema_version: 1,
  artifact_digest: artifact.artifact_digest,
  catalogue_digest: artifact.catalogue_digest,
  effective_from: '2026-11-01T00:00:00.000Z',
  expires_at: '2026-12-01T00:00:00.000Z',
  state: 'ENABLED',
  operations: ['op.a'],
  signature_ref: 'sig',
  ...over,
});
const ok = () => ({ valid: true as const, verifier_ref: 'v' });
const knownGood = { artifact, profile: profile() };

describe('planStagedRecovery coverage gaps', () => {
  it('refuses malformed targets and malformed or missing known-good pairs', () => {
    expect(planStagedRecovery(null, knownGood)).toMatchObject({
      accepted: false,
      refusal: 'TARGET_MALFORMED',
    });
    expect(
      planStagedRecovery({ artifact, profile: profile() }, null),
    ).toMatchObject({
      accepted: false,
      refusal: 'KNOWN_GOOD_MISSING_OR_MALFORMED',
    });
  });

  it('refuses when the known-good pair is itself incompatible', () => {
    const bad = {
      artifact,
      profile: profile({ catalogue_digest: 'sha256:other' }),
    };
    expect(
      planStagedRecovery({ artifact, profile: profile() }, bad),
    ).toMatchObject({
      accepted: false,
      refusal: 'KNOWN_GOOD_INCOMPATIBLE',
    });
  });

  it('refuses a target in a state that cannot be enabled', () => {
    const target = {
      artifact,
      profile: profile({ sequence: 6, state: 'DISABLED' }),
    };
    expect(
      planStagedRecovery(target, knownGood, { verifier: ok }),
    ).toMatchObject({
      accepted: false,
      refusal: 'TARGET_STATE_NOT_RECOVERABLE',
    });
  });

  it('refuses a sequence reused by a different profile', () => {
    const target = {
      artifact,
      profile: profile({ profile_id: 'other', state: 'STAGED' }),
    };
    expect(
      planStagedRecovery(target, knownGood, { verifier: ok }),
    ).toMatchObject({
      accepted: false,
      refusal: 'SEQUENCE_REUSED_BY_DIFFERENT_PROFILE',
    });
  });
});
