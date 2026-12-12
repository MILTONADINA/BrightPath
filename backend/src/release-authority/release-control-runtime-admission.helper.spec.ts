/**
 * CTO-RELEASE-CONTROL-PROPOSAL-001 (ADR-007 Amendment 4, accepted in chat, receipt pending): the
 * release-control operator authority is installed only in a verified practice
 * runtime on a marked practice target. A production-identified runtime, an
 * unverified boot and a practice policy outside its target stay uninstalled
 * EVEN WHEN an operator-session source is registered, so every control
 * operation refuses OPERATOR_SESSION_REQUIRED before the session source or any
 * store is consulted. The session source below is a test double that would
 * answer a perfect session: it proves installation gating only, never an
 * operator journey.
 */
import { Test } from '@nestjs/testing';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  RELEASE_AUTHORITY_CONTROL_AUTHORITY,
  RELEASE_AUTHORITY_OPERATOR_SESSION_SOURCE,
  releaseAuthorityControlProviders,
} from './release-authority-control.providers';
import {
  ReleaseAuthorityControlService,
  type ControlAuthority,
} from './release-authority-control.service';
import { OperatorSessionControlAuthority } from './release-authority-operator-session.adapter';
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
import * as acceptance from './release-control-acceptance.helper';
import { releaseControlAmendmentAccepted } from './release-control-acceptance.helper';
import { releaseControlRuntimeRefusal } from './release-control-runtime-admission.helper';
import type { BootPolicy, DeploymentTarget } from './release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  testObservation,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';

const MARKED = { [PRACTICE_STACK_MARKER]: PRACTICE_STACK_MARKER_VALUE };
const PRACTICE_TARGET: DeploymentTarget = {
  kind: 'SELF_HOSTED',
  instance_id: 'practice-instance-1',
  environment: 'practice-local-staging',
};

function installed(
  policy: BootPolicy,
  target: DeploymentTarget,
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
const practicePolicy = (target: DeploymentTarget = PRACTICE_TARGET) =>
  testPolicy(
    [
      { signer: testSigner('practice-owner'), roles: ['OWNER_APPROVER'] },
      { signer: testSigner('practice-artifact'), roles: ['ARTIFACT_SIGNER'] },
      { signer: testSigner('practice-profile'), roles: ['PROFILE_SIGNER'] },
    ],
    {
      key_registry_root: 'practice-key-registry-root',
      recovery_root: 'practice-recovery-root',
      deployment_targets: [target],
    },
  );

const practiceBoot = () => installed(practicePolicy(), PRACTICE_TARGET);
const productionBoot = () => installed(productionPolicy(), TEST_TARGET);

describe('releaseControlRuntimeRefusal (the one installation predicate)', () => {
  it("the owner's signed acceptance receipt of Amendment 4 verifies in this tree", () => {
    expect(releaseControlAmendmentAccepted()).toBe(true);
  });

  it('admits only a verified practice policy on a marked practice target', () => {
    expect(releaseControlRuntimeRefusal(practiceBoot(), MARKED)).toBeNull();
  });

  it('refuses a verified production boot without a verified acceptance', () => {
    expect(releaseControlRuntimeRefusal(productionBoot(), {}, false)).toBe(
      'RELEASE_CONTROL_AMENDMENT_NOT_ACCEPTED',
    );
  });

  it("admits a verified production boot by default now that the owner's receipt verifies", () => {
    expect(releaseControlRuntimeRefusal(productionBoot(), {})).toBeNull();
  });

  it('a signed acceptance would admit a verified production boot, never an unverified or off-target one', () => {
    expect(releaseControlRuntimeRefusal(productionBoot(), {}, true)).toBeNull();
    expect(
      releaseControlRuntimeRefusal(uninstalledBootSource({}), {}, true),
    ).toBe('RELEASE_CONTROL_BOOT_UNVERIFIED');
    expect(releaseControlRuntimeRefusal(practiceBoot(), {}, true)).toBe(
      'RELEASE_CONTROL_PRACTICE_TARGET_REFUSED',
    );
  });

  it('refuses an uninstalled or tampered boot as unverified', () => {
    expect(releaseControlRuntimeRefusal(uninstalledBootSource({}), {})).toBe(
      'RELEASE_CONTROL_BOOT_UNVERIFIED',
    );
    expect(
      releaseControlRuntimeRefusal(
        { ...practiceBoot(), anchor_digest: sha256Digest('other bytes') },
        MARKED,
      ),
    ).toBe('RELEASE_CONTROL_BOOT_UNVERIFIED');
    expect(
      releaseControlRuntimeRefusal(
        { ...practiceBoot(), artifact_manifest_digest: null },
        MARKED,
      ),
    ).toBe('RELEASE_CONTROL_BOOT_UNVERIFIED');
  });

  it.each([
    ['a practice policy on an unmarked runtime', practiceBoot(), {}],
    [
      'the practice marker on Vercel',
      practiceBoot(),
      { ...MARKED, VERCEL: '1' },
    ],
    ['the practice marker with a production policy', productionBoot(), MARKED],
    [
      'an invalid marker value',
      practiceBoot(),
      { [PRACTICE_STACK_MARKER]: 'practice' },
    ],
  ])('refuses %s', (_name, boot, env) => {
    expect(releaseControlRuntimeRefusal(boot, env)).toBe(
      'RELEASE_CONTROL_PRACTICE_TARGET_REFUSED',
    );
  });

  it('refuses a practice policy bound to a production-identified target', () => {
    const production: DeploymentTarget = {
      kind: 'SELF_HOSTED',
      instance_id: 'prod-1',
      environment: 'production',
    };
    expect(
      releaseControlRuntimeRefusal(
        installed(practicePolicy(production), production),
        MARKED,
      ),
    ).toBe('RELEASE_CONTROL_PRACTICE_TARGET_REFUSED');
  });
});

describe('control authority installation through the real provider factory', () => {
  const calls: string[] = [];
  const fatal = (name: string, methods: string[]) =>
    Object.fromEntries(
      methods.map((method) => [
        method,
        () => {
          calls.push(`${name}.${method}`);
          throw new Error(`store ${name} must not be reached`);
        },
      ]),
    );
  const sessions = {
    resolve: (reference: string) => {
      calls.push(`session.${reference}`);
      return Promise.resolve(null);
    },
  };
  const saved = process.env[PRACTICE_STACK_MARKER];

  afterEach(() => {
    calls.length = 0;
    if (saved === undefined) delete process.env[PRACTICE_STACK_MARKER];
    else process.env[PRACTICE_STACK_MARKER] = saved;
  });

  async function compile(boot: ReleaseAuthorityBootSource) {
    const ref = await Test.createTestingModule({
      providers: [
        { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
        {
          provide: RELEASE_AUTHORITY_OPERATOR_SESSION_SOURCE,
          useValue: sessions,
        },
        {
          provide: ReleaseAuthorityAdmissionStore,
          useValue: fatal('admissions', ['admitArtifact', 'admitProfile']),
        },
        {
          provide: ReleaseAuthorityStore,
          useValue: fatal('store', ['transition', 'lookupIntent']),
        },
        {
          provide: ReleaseAuthorityControlStore,
          useValue: fatal('effects', ['revokeKey', 'changeCohort']),
        },
        ...releaseAuthorityControlProviders(),
      ],
    }).compile();
    return {
      authority: ref.get<ControlAuthority>(RELEASE_AUTHORITY_CONTROL_AUTHORITY),
      control: ref.get(ReleaseAuthorityControlService),
    };
  }

  it('installs the adapter in a verified practice runtime', async () => {
    process.env[PRACTICE_STACK_MARKER] = PRACTICE_STACK_MARKER_VALUE;
    const { authority } = await compile(practiceBoot());
    expect(authority).toBeInstanceOf(OperatorSessionControlAuthority);
    expect((await authority.context())?.target).toEqual(PRACTICE_TARGET);
  });

  it("installs the adapter for a verified production boot now that the owner's receipt verifies", async () => {
    delete process.env[PRACTICE_STACK_MARKER];
    const { authority } = await compile(productionBoot());
    expect(authority).toBeInstanceOf(OperatorSessionControlAuthority);
  });

  it.each([
    [
      'a verified production boot whose owner receipt does not verify',
      productionBoot,
      false,
      true,
    ],
    ['an uninstalled boot', () => uninstalledBootSource({}), false, false],
    ['a practice policy on an unmarked runtime', practiceBoot, false, false],
    ['the marker with a production policy', productionBoot, true, false],
  ])(
    'keeps %s uninstalled: every operation refuses before session or store',
    async (_name, boot, marked, receiptRefused) => {
      // The committed owner receipt verifies, so "not accepted" is produced by
      // refusing the receipt check itself, exactly as an absent or invalid
      // receipt would (each proved on files in release-control-acceptance.helper.spec.ts).
      const refusedReceipt = receiptRefused
        ? jest
            .spyOn(acceptance, 'releaseControlAmendmentAccepted')
            .mockReturnValue(false)
        : undefined;
      try {
        if (marked)
          process.env[PRACTICE_STACK_MARKER] = PRACTICE_STACK_MARKER_VALUE;
        else delete process.env[PRACTICE_STACK_MARKER];
        const { authority, control } = await compile(boot());
        expect(authority).not.toBeInstanceOf(OperatorSessionControlAuthority);
        const intent = {
          intent_id: 'i-1',
          request_id: 'r-1',
          actor_ref: 'p-1',
        };
        const refused = {
          outcome: 'REFUSED',
          code: 'OPERATOR_SESSION_REQUIRED',
        };
        await expect(
          control.admitArtifact('ref-1', '{}', intent),
        ).resolves.toEqual(refused);
        await expect(
          control.admitProfile('ref-1', '{}', intent),
        ).resolves.toEqual(refused);
        await expect(control.lookup('ref-1', 'intent-1')).resolves.toEqual(
          refused,
        );
        expect(calls).toEqual([]);
      } finally {
        refusedReceipt?.mockRestore();
      }
    },
  );
});
