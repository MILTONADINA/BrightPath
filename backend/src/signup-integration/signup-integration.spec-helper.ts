import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import { BffHttpPolicy } from '../auth/bff-http-policy.helper';
import { sha256Digest } from '../release-authority/release-authority-canonical.helper';
import {
  testPolicy,
  testObservation,
  testSigner,
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
} from '../release-authority/testing/release-authority.fixtures';
import {
  PRACTICE_STACK_MARKER,
  PRACTICE_STACK_MARKER_VALUE,
} from '../release-authority/practice-release-stack.helper';
import type { ReleaseAuthorityBootSource } from '../release-authority/release-authority-gate.helper';
import type { DeploymentTarget } from '../release-authority/release-authority.types';
import {
  SignupPreSchoolStore,
  type PreSchoolSession,
} from './signup-pre-school.store';
import { SignupPersonBffService } from './signup-person-bff.service';
import type { SignupPersonBffRuntime } from './signup-person-bff.runtime';
import { SignupPracticeMailbox } from '../auth/self-signup/signup-practice-mailbox.helper';
import {
  registration,
  challengeId,
} from '../auth/self-signup/signup.spec-helper';

export const origin = 'https://practice.test';
export function custodyCrypto() {
  return new BffSessionCrypto('v1', [
    {
      id: 'v1',
      handleKey: Buffer.alloc(32, 1),
      encryptionKey: Buffer.alloc(32, 2),
    },
  ]);
}
export function bootFixture(
  // A test that signs an operator roster passes its own owner signer.
  owner = testSigner('practice-owner'),
): ReleaseAuthorityBootSource {
  const target: DeploymentTarget = {
    kind: 'SELF_HOSTED',
    instance_id: 'practice-test',
    environment: 'practice-local',
  };
  const policy = testPolicy(
    [
      { signer: owner, roles: ['OWNER_APPROVER'] },
      { signer: testSigner('practice-artifact'), roles: ['ARTIFACT_SIGNER'] },
      { signer: testSigner('practice-profile'), roles: ['PROFILE_SIGNER'] },
    ],
    {
      key_registry_root: 'practice-registry',
      recovery_root: 'practice-recovery',
      deployment_targets: [target],
    },
  );
  const bytes = JSON.stringify(policy);
  return {
    policy_bytes: bytes,
    anchor_digest: sha256Digest(bytes),
    observation: testObservation({ target }),
    target,
    catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: TEST_CATALOGUE_IDS },
    artifact_manifest_digest: sha256Digest('fixture-artifact'),
  };
}
export function practiceEnvironment(): Record<string, string | undefined> {
  return {
    NODE_ENV: 'test',
    SELF_SIGNUP_ENABLED: 'true',
    [PRACTICE_STACK_MARKER]: PRACTICE_STACK_MARKER_VALUE,
  };
}
export function sessionRow(
  overrides: Partial<PreSchoolSession> = {},
): PreSchoolSession {
  return {
    id: '10000000-0000-4000-8000-000000000010',
    stage: 'register',
    challenge_id: null,
    subject_id: null,
    revision: 0,
    expires_at: new Date(Date.now() + 600_000),
    ...overrides,
  };
}
export function bffFixture() {
  const crypto = custodyCrypto();
  const { handle } = crypto.createHandle();
  const query = jest.fn().mockResolvedValue([sessionRow()]);
  const sessions = new SignupPreSchoolStore(
    { $queryRaw: query },
    crypto,
    'practice-v1',
    86400,
  );
  const person = {
    register: jest
      .fn()
      .mockResolvedValue({ accepted: true, challenge_id: challengeId }),
    confirm: jest.fn().mockResolvedValue({ confirmed: true }),
  };
  const registrations = {
    readChallenge: jest
      .fn()
      .mockResolvedValue(
        registration({ state: 'confirmed', verified_at: new Date() }),
      ),
  };
  const service = new SignupPersonBffService(sessions, person, registrations);
  const admission = { assertPractice: jest.fn() };
  const policy = new BffHttpPolicy(origin, 86400, crypto);
  const mailbox = new SignupPracticeMailbox(() => ({ NODE_ENV: 'test' }));
  const openSchool = { open: jest.fn() };
  return {
    openSchool,
    crypto,
    handle,
    query,
    sessions,
    person,
    registrations,
    service,
    admission,
    policy,
    runtime: {
      service,
      admission,
      bff: { policy },
      mailbox,
      openSchool: openSchool as SignupPersonBffRuntime['openSchool'],
    },
  };
}
