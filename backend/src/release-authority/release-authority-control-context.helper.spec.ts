/**
 * ADR-007 §2 / D-AC12-1..5 / D-CP-2: the registered control-context source is
 * derived only from the verified boot installation, re-verified on every
 * call, and refuses a practice policy outside an exactly marked practice
 * target. Registering it alone installs nothing: with no operator-session
 * source the control authority stays uninstalled and every admission and
 * transition refuses OPERATOR_SESSION_REQUIRED before any store.
 */
import { Test } from '@nestjs/testing';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  bootControlContext,
  bootControlContextSource,
} from './release-authority-control-context.helper';
import {
  RELEASE_AUTHORITY_CONTROL_AUTHORITY,
  RELEASE_AUTHORITY_CONTROL_CONTEXT_SOURCE,
  releaseAuthorityControlProviders,
} from './release-authority-control.providers';
import { ReleaseAuthorityControlService } from './release-authority-control.service';
import type { ControlAuthority } from './release-authority-control.service';
import type { ControlContextSource } from './release-authority-operator-session.adapter';
import { ReleaseAuthorityAdmissionStore } from './release-authority-admission.service';
import { ReleaseAuthorityControlStore } from './release-authority-control-store.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import {
  RELEASE_AUTHORITY_BOOT,
  uninstalledBootSource,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import {
  PRACTICE_STACK_MARKER,
  PRACTICE_STACK_MARKER_VALUE,
} from './practice-release-stack.helper';
import type { BootPolicy, DeploymentTarget } from './release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  testObservation,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';

const NOW = new Date('2026-12-08T12:00:00.000Z');
const NO_ENV = {};
const MARKED = { [PRACTICE_STACK_MARKER]: PRACTICE_STACK_MARKER_VALUE };

function installed(
  policy: BootPolicy,
  target: DeploymentTarget = TEST_TARGET,
): ReleaseAuthorityBootSource {
  const bytes = JSON.stringify(policy);
  return {
    policy_bytes: bytes,
    anchor_digest: sha256Digest(bytes),
    observation: testObservation({ target }),
    catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: TEST_CATALOGUE_IDS },
    target,
    artifact_manifest_digest: sha256Digest('installed-artifact-manifest'),
  };
}

const productionPolicy = () =>
  testPolicy([
    { signer: testSigner('owner-key'), roles: ['OWNER_APPROVER'] },
    { signer: testSigner('artifact-key'), roles: ['ARTIFACT_SIGNER'] },
    { signer: testSigner('profile-key'), roles: ['PROFILE_SIGNER'] },
  ]);

const PRACTICE_TARGET: DeploymentTarget = {
  kind: 'SELF_HOSTED',
  instance_id: 'practice-instance-1',
  environment: 'practice-local-staging',
};
const practicePolicy = () =>
  testPolicy(
    [
      { signer: testSigner('practice-owner'), roles: ['OWNER_APPROVER'] },
      { signer: testSigner('practice-artifact'), roles: ['ARTIFACT_SIGNER'] },
      { signer: testSigner('practice-profile'), roles: ['PROFILE_SIGNER'] },
    ],
    {
      key_registry_root: 'practice-key-registry-root',
      recovery_root: 'practice-recovery-root',
      deployment_targets: [PRACTICE_TARGET],
    },
  );

describe('control context from the verified boot installation', () => {
  it('yields the installed policy, target and catalogue, and nothing from a request', () => {
    const boot = installed(productionPolicy());
    const ctx = bootControlContext(boot, NO_ENV, NOW);
    expect(ctx).not.toBeNull();
    expect(ctx?.policy_digest).toBe(boot.anchor_digest);
    expect(ctx?.target).toEqual(TEST_TARGET);
    expect(ctx?.catalogue_digest).toBe(TEST_CATALOGUE_DIGEST);
    expect(ctx?.catalogue_ids).toBe(TEST_CATALOGUE_IDS);
    expect(ctx?.now).toEqual(NOW);
    expect(ctx?.policy).toEqual(JSON.parse(boot.policy_bytes ?? 'null'));
  });

  it('leaves observed_build and profile_contract unset (owner decision OD-RUNTIME-3)', () => {
    const ctx = bootControlContext(installed(productionPolicy()), NO_ENV, NOW);
    expect(ctx).not.toBeNull();
    expect(ctx && 'observed_build' in ctx).toBe(false);
    expect(ctx && 'profile_contract' in ctx).toBe(false);
  });

  it('refuses an uninstalled boot source', () => {
    expect(bootControlContext(uninstalledBootSource({}), NO_ENV, NOW)).toBe(
      null,
    );
  });

  it.each([
    ['policy_bytes'],
    ['anchor_digest'],
    ['observation'],
    ['catalogue'],
    ['target'],
    ['artifact_manifest_digest'],
  ] as const)('refuses a boot source without %s', (field) => {
    const boot = { ...installed(productionPolicy()), [field]: null };
    expect(bootControlContext(boot, NO_ENV, NOW)).toBeNull();
  });

  it('re-verifies the policy bytes against the anchor on every call', () => {
    const boot = installed(productionPolicy());
    const tampered = {
      ...boot,
      policy_bytes: JSON.stringify({
        ...productionPolicy(),
        policy_version: 2,
      }),
    };
    expect(bootControlContext(tampered, NO_ENV, NOW)).toBeNull();
  });

  it('refuses a policy whose verification fails against the boot observation', () => {
    const boot = installed(productionPolicy());
    const wrongVerifier = {
      ...boot,
      observation: testObservation({ verifier_digest: sha256Digest('other') }),
    };
    expect(bootControlContext(wrongVerifier, NO_ENV, NOW)).toBeNull();
  });

  it('refuses a practice policy on an unmarked runtime', () => {
    const boot = installed(practicePolicy(), PRACTICE_TARGET);
    expect(bootControlContext(boot, NO_ENV, NOW)).toBeNull();
  });

  it('refuses the practice marker on a hosted (production-identified) runtime', () => {
    const boot = installed(practicePolicy(), PRACTICE_TARGET);
    expect(
      bootControlContext(boot, { ...MARKED, VERCEL: '1' }, NOW),
    ).toBeNull();
  });

  it('refuses the practice marker with a non-practice policy', () => {
    const boot = installed(productionPolicy());
    expect(bootControlContext(boot, MARKED, NOW)).toBeNull();
  });

  it('admits a practice policy only on an exactly marked practice target', () => {
    const boot = installed(practicePolicy(), PRACTICE_TARGET);
    expect(bootControlContext(boot, MARKED, NOW)?.target).toEqual(
      PRACTICE_TARGET,
    );
  });

  it('the source reads the server clock at resolve time', async () => {
    let t = NOW.getTime();
    const source = bootControlContextSource(
      installed(productionPolicy()),
      NO_ENV,
      () => t,
    );
    expect((await source.resolve())?.now).toEqual(NOW);
    t += 1000;
    expect((await source.resolve())?.now).toEqual(new Date(t));
  });
});

describe('registered control-context source without an operator-session source', () => {
  const calls: string[] = [];
  const fatal = (name: string, methods: readonly string[]) =>
    Object.fromEntries(
      methods.map((method) => [
        method,
        () => {
          calls.push(`${name}.${method}`);
          throw new Error(`store ${name} must not be reached`);
        },
      ]),
    );

  it('registers the context source but keeps the control authority uninstalled', async () => {
    const boot = installed(productionPolicy());
    const ref = await Test.createTestingModule({
      providers: [
        { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
        {
          provide: ReleaseAuthorityAdmissionStore,
          useValue: fatal('admissions', ['admitArtifact', 'admitProfile']),
        },
        {
          provide: ReleaseAuthorityStore,
          useValue: fatal('store', ['transition', 'lookup']),
        },
        {
          provide: ReleaseAuthorityControlStore,
          useValue: fatal('effects', ['revokeKey', 'changeCohort']),
        },
        ...releaseAuthorityControlProviders(),
      ],
    }).compile();

    const source = ref.get<ControlContextSource>(
      RELEASE_AUTHORITY_CONTROL_CONTEXT_SOURCE,
    );
    expect((await source.resolve())?.policy_digest).toBe(boot.anchor_digest);

    const authority = ref.get<ControlAuthority>(
      RELEASE_AUTHORITY_CONTROL_AUTHORITY,
    );
    await expect(authority.session('any-session')).resolves.toBeNull();
    await expect(authority.context()).resolves.toBeNull();

    const control = ref.get(ReleaseAuthorityControlService);
    const intent = { intent_id: 'i-1', request_id: 'r-1', actor_ref: 'p-1' };
    await expect(
      control.admitArtifact('any-session', '{}', intent),
    ).resolves.toMatchObject({
      outcome: 'REFUSED',
      code: 'OPERATOR_SESSION_REQUIRED',
    });
    await expect(
      control.admitProfile('any-session', '{}', intent),
    ).resolves.toMatchObject({
      outcome: 'REFUSED',
      code: 'OPERATOR_SESSION_REQUIRED',
    });
    expect(calls).toEqual([]);
  });
});
