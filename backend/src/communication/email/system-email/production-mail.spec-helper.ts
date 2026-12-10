import { Test } from '@nestjs/testing';
import { ReleaseAuthorityGate } from '../../../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../../../release-authority/release-authority-store.service';
import {
  RELEASE_AUTHORITY_BOOT,
  type ReleaseAuthorityBootSource,
} from '../../../release-authority/release-authority-gate.helper';
import type { SelectableManifest } from '../../../release-authority/release-authority.types';
import type { ExecutionBoundaryDefinition } from '../../../release-authority/release-authority-execution-boundary.helper';
import { sha256Digest } from '../../../release-authority/release-authority-canonical.helper';
import {
  TEST_TARGET,
  TEST_CATALOGUE_DIGEST,
  testObservation,
  testPolicy,
  testSigner,
  testBaselineBody,
  signEnvelope,
  manifestDigest,
  testPublicationScope,
} from '../../../release-authority/testing/release-authority.fixtures';
import { deploymentTargetKey } from '../../../release-authority/release-authority.types';
import {
  SYSTEM_EMAIL_CANDIDATE_BINDINGS,
  SystemEmailReleaseAdmission,
} from './system-email-release-admission.helper';

/** TEST ONLY. No private key, profile or candidate registry is written to disk. */
export async function practiceMailAdmission(
  enabled: readonly string[] = SYSTEM_EMAIL_CANDIDATE_BINDINGS.map((b) => b.id),
) {
  const signer = testSigner('test-mail-owner');
  const policy = testPolicy([
    { signer, roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'] },
  ]);
  const bytes = JSON.stringify(policy);
  const artifact = sha256Digest('test-mail-artifact');
  const target = deploymentTargetKey(TEST_TARGET);
  const body = testBaselineBody(artifact, { enabled_operations: [...enabled] });
  const manifest: SelectableManifest = {
    manifest_digest: manifestDigest(body),
    target_key: target,
    state: 'ENABLED',
    cohort: null,
    scope_kind: 'PUBLICATION',
    sequence: body.sequence,
    effective_from: new Date(body.effective_from),
    effective_to: new Date(body.effective_to),
    enabled_operations: [...enabled],
    policy_digest: sha256Digest(bytes),
    artifact_manifest_digest: artifact,
    manifest_bytes: signEnvelope(body, [signer]),
  };
  const definitions = new Map<CallableFunction, ExecutionBoundaryDefinition>();
  for (const binding of SYSTEM_EMAIL_CANDIDATE_BINDINGS) {
    definitions.set(binding.handler, {
      operation_id: binding.id,
      kind: 'CHILD_EFFECT',
      scope_kind: 'PUBLICATION',
      authentication: 'MACHINE',
      dependencies: binding.id === 'communication.system_email.resend' ? [] : ['communication.system_email.resend'],
      resolve: () =>
        Promise.resolve({
          scope: testPublicationScope(),
          surface_channel: { surface: 'PORTAL', channel: 'web-production' },
          authentication: 'MACHINE',
          checks: 'PERMITTED',
          intent_id: 'practice-intent',
          effect_id: 'practice-effect',
        }),
    });
  }
  const boot: ReleaseAuthorityBootSource = {
    policy_bytes: bytes,
    anchor_digest: sha256Digest(bytes),
    observation: testObservation(),
    catalogue: {
      digest: TEST_CATALOGUE_DIGEST,
      ids: new Set(SYSTEM_EMAIL_CANDIDATE_BINDINGS.map((b) => b.id)),
    },
    target: TEST_TARGET,
    artifact_manifest_digest: artifact,
    execution: { definitions },
  };
  const state = {
    manifests: [manifest],
    generation: 1n,
    now: new Date('2026-12-08T12:00:00Z'),
  };
  const snapshot = jest.fn(() =>
    Promise.resolve({ ...state, target_key: target }),
  );
  const moduleRef = await Test.createTestingModule({
    providers: [
      ReleaseAuthorityGate,
      SystemEmailReleaseAdmission,
      { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
      {
        provide: ReleaseAuthorityStore,
        useValue: {
          snapshot,
          generation: () => Promise.resolve(state.generation),
          cohortAssignments: () => Promise.resolve([]),
        },
      },
    ],
  }).compile();
  return {
    admission: moduleRef.get(SystemEmailReleaseAdmission),
    state,
    snapshot,
    corruptSignature: () => {
      manifest.manifest_bytes = signEnvelope(body, [testSigner('untrusted')]);
    },
    close: () => moduleRef.close(),
  };
}

export function productionMailEnv(): Record<string, string | undefined> {
  return {
    NODE_ENV: 'production',
    EMAIL_TRANSPORT: 'resend',
    RESEND_API_KEY: 'test-only-provider-placeholder',
    SYSTEM_EMAIL_ENABLED: 'true',
    SYSTEM_EMAIL_NAMESPACE: 'test-only-mail',
    SYSTEM_EMAIL_PROVIDER_ACCOUNT: 'test-resend',
    SYSTEM_EMAIL_SENDER: 'identity@example.test',
    SYSTEM_EMAIL_APPROVED_ORIGINS: 'https://portal.example.test',
    SYSTEM_EMAIL_TEMPLATE_VERSIONS: 'identity-v1',
    SYSTEM_EMAIL_MAX_PAYLOAD_BYTES: '8192',
    SYSTEM_EMAIL_FINGERPRINT_KEY: Buffer.alloc(32, 7).toString('base64url'),
    SYSTEM_EMAIL_ISSUANCE_WINDOW_SECONDS: '3600',
    SYSTEM_EMAIL_MAX_PASSWORD_RECOVERY_LINK: '5',
    SYSTEM_EMAIL_MAX_ACCOUNT_SETUP_LINK: '5',
    SYSTEM_EMAIL_MAX_SIGNUP_RESUME_LINK: '5',
    SYSTEM_EMAIL_MAX_SIGNUP_VERIFICATION_CODE: '5',
    SYSTEM_EMAIL_MAX_ONBOARDING_VERIFICATION_CODE: '5',
  };
}
