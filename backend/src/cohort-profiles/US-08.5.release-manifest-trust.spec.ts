import { generateKeyPairSync, sign, type KeyObject } from 'crypto';
import { ErrorCode } from '../common/errors/error-codes';
import type { CohortProfileCapability } from '../common/capabilities/cohort-profiles.capabilities';
import { sha256Hex } from '../common/release-manifest-verifier';
import { admitReleaseOperation } from '../common/release-trust-admission.helper';
import {
  PINNED_RELEASE_TRUST_REGISTRY,
  type ReleaseQuorumAction,
  type ReleaseSignerRole,
  type ReleaseTrustRegistry,
  type ReleaseTrustedKey,
} from '../common/release-trust-registry';
import { CohortProfilesAccessService } from './cohort-profiles-access.service';
import {
  draftedByAnother,
  steppedUp,
} from './testing/operator-write.spec-helper';
import {
  AncestryReleaseProvenance,
  promotionAncestryDefect,
  UnavailableReleaseAncestryFacts,
  type ReleaseCommitFacts,
} from './release-ancestry.helper';
import { CohortProfileReleaseControlController } from './release-control.controller';
import { ReleaseControlReadService } from './release-control-read.service';
import { ReleaseManifestAdmissionService } from './release-manifest-admission.service';
import { ReleaseManifestTransitionService } from './release-manifest-transition.service';
import { transitionPayload } from './release-transition.helper';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

/**
 * US-08.5 Verify a release manifest against a pinned trust registry (feature
 * 08; BP-RELEASE-TRUST-001 with BP-RELEASE-AC-006, BP-BLUEPRINT-0025-R01,
 * 0334-R02 and 0384-R02).
 *
 * Independent test: manifests signed by a wrong, revoked or expired key, with
 * insufficient quorum, an older sequence or broken dev-to-main ancestry are
 * each denied; a correctly signed, in-sequence, ancestry-clean manifest
 * verifies. Driven end to end through CohortProfileReleaseControlController ->
 * ReleaseManifestAdmissionService / ReleaseManifestTransitionService with the
 * real verifier, a fixture registry and an independent ancestry fact source.
 */
const PLATFORM = '33333333-3333-4333-8333-333333333333';
const req = { user: { sub: PLATFORM } };
const HOUR = 60 * 60 * 1000;
const D = (c: string) => c.repeat(64);
const C40 = (c: string) => c.repeat(40);
const RELEASE = C40('1');
const MAIN_PREV = C40('2');
const DEV_HEAD = C40('3');
const RECONCILE = C40('4');
const DEV_TIP = C40('5');

type Pair = { publicKey: KeyObject; privateKey: KeyObject };
const pairs = new Map<string, Pair>();
const pairFor = (id: string): Pair => {
  if (!pairs.has(id)) pairs.set(id, generateKeyPairSync('ed25519'));
  return pairs.get(id)!;
};
const trusted = (
  key_id: string,
  roles: ReleaseSignerRole[],
  over: Partial<ReleaseTrustedKey> = {},
): ReleaseTrustedKey => ({
  key_id,
  algorithm: 'ed25519',
  public_key_pem: pairFor(key_id)
    .publicKey.export({ type: 'spki', format: 'pem' })
    .toString(),
  roles,
  valid_from: '2020-01-01T00:00:00Z',
  valid_until: '2099-01-01T00:00:00Z',
  revoked_at: null,
  ...over,
});

const NOW = Date.now();
const KEYS = [
  trusted('approver-1', ['release_approver']),
  trusted('approver-2', ['release_approver']),
  trusted('promoter-1', ['promoter']),
  trusted('emergency-1', ['emergency_disable']),
  trusted('attester-1', ['build_attester']),
  trusted('revoked-1', ['release_approver'], {
    revoked_at: '2021-01-01T00:00:00Z',
  }),
  trusted('expired-1', ['release_approver'], {
    valid_until: '2021-01-01T00:00:00Z',
  }),
  trusted('rotation-old', ['release_approver'], {
    valid_until: new Date(NOW + HOUR).toISOString(),
  }),
  trusted('rotation-new', ['release_approver'], {
    valid_from: new Date(NOW - HOUR).toISOString(),
  }),
];
const registry = (
  quorum: Partial<Record<ReleaseQuorumAction, number>> = {},
): ReleaseTrustRegistry => ({
  registry_version: 7,
  keys: KEYS,
  quorum: {
    ADMIT: { role: 'release_approver', threshold: quorum.ADMIT ?? 1 },
    ACTIVATE: { role: 'promoter', threshold: 1 },
    SUSPEND: { role: 'emergency_suspend', threshold: 1 },
    REVOKE: { role: 'emergency_disable', threshold: 1 },
    ROLLBACK: { role: 'emergency_disable', threshold: 1 },
  },
});

const BINDINGS = {
  jurisdiction: 'KE',
  institution: 'secondary-day',
  locale: 'en',
  device: 'entry-android-3gb',
  identity: 'staff-portal',
  provider: 'none',
  journey_data_owner: 'school-admin',
};
const manifest = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    schema_version: 1,
    manifest_id: 'm-6',
    sequence: 6,
    predecessor_digest: D('a'),
    not_before: '2020-01-01T00:00:00Z',
    not_after: '2099-01-01T00:00:00Z',
    target_environment: 'staging',
    cohort_key: 'first-school',
    profile: {
      profile_key: 'first-school-portal-v1',
      version: 2,
      bindings: BINDINGS,
    },
    artifact_set_digest: D('b'),
    operation_catalogue_digest: D('c'),
    dependency_graph_digest: D('d'),
    configuration_digest: D('e'),
    evidence_digest: D('f'),
    issuer: 'release-lane',
    provenance: { commit_sha: RELEASE, ci_run_ref: 'run-1' },
    controls: { suspendable: true, revocable: true, rollback_to_digest: null },
    enabled_operations: [],
    ...over,
  });
const sig = (payload: string, key_id: string, signer = key_id) => ({
  key_id,
  algorithm: 'ed25519',
  signature: sign(
    null,
    Buffer.from(payload),
    pairFor(signer).privateKey,
  ).toString('base64'),
});

const cleanFacts = (
  over: Partial<ReleaseCommitFacts> = {},
): ReleaseCommitFacts => ({
  commit_sha: RELEASE,
  parents: [MAIN_PREV, DEV_HEAD],
  on_main: true,
  previous_main_head: MAIN_PREV,
  promoted_dev_head: DEV_HEAD,
  reconciliation: {
    commit_sha: RECONCILE,
    parents: [DEV_TIP, RELEASE],
    reachable_from_dev: true,
  },
  ci_receipt: { commit_sha: RELEASE, run_ref: 'run-1', conclusion: 'success' },
  ...over,
});

function harness(
  opts: {
    reg?: ReleaseTrustRegistry;
    facts?: ReleaseCommitFacts | null;
    head?: { sequence: number; manifest_digest: string } | null;
    rollbackTargets?: string[];
    granted?: CohortProfileCapability[];
  } = {},
) {
  const prisma = cohortProfilesPrismaDouble();
  const head =
    opts.head === undefined
      ? { sequence: 5, manifest_digest: D('a') }
      : opts.head;
  prisma.release_manifests.findFirst.mockImplementation(
    ({ where }: { where: { manifest_digest?: string } }) =>
      Promise.resolve(
        where.manifest_digest
          ? (opts.rollbackTargets ?? []).includes(where.manifest_digest)
            ? { id: 'target' }
            : null
          : head,
      ),
  );
  prisma.release_manifests.create.mockImplementation(
    ({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({ id: '77777777-7777-4777-8777-777777777777', ...data }),
  );
  const source = {
    facts: jest
      .fn()
      .mockResolvedValue(opts.facts === undefined ? cleanFacts() : opts.facts),
  };
  const reg = opts.reg ?? registry();
  const granted = opts.granted ?? [
    'release.manifest.admit',
    'release.manifest.transition',
    'release.manifest.read',
    'release.cohort.read',
  ];
  const access = new CohortProfilesAccessService(
    {
      platformGranted: (a: string, c: CohortProfileCapability) =>
        Promise.resolve(a === PLATFORM && granted.includes(c)),
      tenantGranted: () => Promise.resolve(false),
    },
    steppedUp,
    draftedByAnother,
  );
  const admission = new ReleaseManifestAdmissionService(
    { requireOperatorAtEffect: async () => undefined },
    prisma as never,
    reg,
    new AncestryReleaseProvenance(source),
  );
  const transitions = new ReleaseManifestTransitionService(
    { requireOperatorAtEffect: async () => undefined },
    prisma as never,
    reg,
  );
  const controller = new CohortProfileReleaseControlController(
    access,
    admission,
    transitions,
    new ReleaseControlReadService(prisma as never),
    // Feature 30 FR-057: this spec's grant list stands in for the drafter check.
    {
      assertTransition: (actor: string) =>
        access.requirePlatform(actor, 'release.manifest.transition'),
    } as never,
  );
  return { prisma, controller, admission, source };
}

let n = 0;
const admitDto = (bytes: string, signatures: ReturnType<typeof sig>[]) => ({
  intent_id: `admit-${++n}`,
  manifest: bytes,
  signatures,
});
async function code(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (e) {
    return (e as { code?: string }).code;
  }
  return 'ADMITTED';
}

describe('US-08.5 release trust against a pinned authorized-key registry', () => {
  const env = process.env.BRIGHTPATH_RELEASE_ENVIRONMENT;
  beforeEach(() => {
    process.env.BRIGHTPATH_RELEASE_ENVIRONMENT = 'staging';
  });
  afterAll(() => {
    if (env === undefined) delete process.env.BRIGHTPATH_RELEASE_ENVIRONMENT;
    else process.env.BRIGHTPATH_RELEASE_ENVIRONMENT = env;
  });

  it('verifies a correctly signed, in-sequence, ancestry-clean manifest and records receipt and audit atomically', async () => {
    const { controller, prisma, source } = harness();
    const bytes = manifest();
    const row = await controller.admit(
      req,
      admitDto(bytes, [sig(bytes, 'approver-1')]),
    );
    expect(row).toMatchObject({
      sequence: 6,
      state: 'ADMITTED',
      manifest_digest: sha256Hex(bytes),
    });
    expect(source.facts).toHaveBeenCalledWith(RELEASE, 'run-1');
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(
      prisma.manifest_transitions.create.mock.calls[0][0].data,
    ).toMatchObject({
      from_state: null,
      to_state: 'ADMITTED',
      receipt_digest: sha256Hex(bytes),
    });
    expect(
      prisma.control_plane_audit_facts.create.mock.calls[0][0].data,
    ).toMatchObject({
      action: 'release.manifest.admitted',
      outcome_code: 'ADMITTED',
    });
  });

  it.each([
    [
      'wrong key (registered id, other private key)',
      () => [sig(manifest(), 'approver-1', 'intruder')],
      ErrorCode.RELEASE_SIGNATURE_INVALID,
    ],
    [
      'unknown key',
      () => [sig(manifest(), 'intruder')],
      ErrorCode.RELEASE_KEY_UNKNOWN,
    ],
    [
      'revoked key (compromise or loss)',
      () => [sig(manifest(), 'revoked-1')],
      ErrorCode.RELEASE_KEY_REVOKED,
    ],
    [
      'expired key',
      () => [sig(manifest(), 'expired-1')],
      ErrorCode.RELEASE_KEY_EXPIRED,
    ],
    [
      'key without the approver role',
      () => [sig(manifest(), 'attester-1')],
      ErrorCode.RELEASE_QUORUM_INSUFFICIENT,
    ],
    [
      'conflicting quorum (same key twice)',
      () => [sig(manifest(), 'approver-1'), sig(manifest(), 'approver-1')],
      ErrorCode.RELEASE_QUORUM_INSUFFICIENT,
    ],
    [
      'a valid signature beside an invalid one',
      () => [sig(manifest(), 'approver-1'), sig('other bytes', 'approver-2')],
      ErrorCode.RELEASE_SIGNATURE_INVALID,
    ],
  ])(
    'denies activation for a %s and audits the reason code only',
    async (_label, signatures, expected) => {
      const { controller, prisma } = harness();
      expect(
        await code(controller.admit(req, admitDto(manifest(), signatures()))),
      ).toBe(expected);
      expect(prisma.release_manifests.create).not.toHaveBeenCalled();
      const audit =
        prisma.control_plane_audit_facts.create.mock.calls[0][0].data;
      expect(audit).toMatchObject({
        action: 'release.manifest.refused',
        outcome_code: expected,
      });
      expect(JSON.stringify(audit)).not.toMatch(
        /approver|intruder|revoked-1|expired-1|BEGIN PUBLIC KEY/,
      );
    },
  );

  it('denies insufficient quorum and admits once distinct approvers meet the threshold', async () => {
    const bytes = manifest();
    expect(
      await code(
        harness({ reg: registry({ ADMIT: 2 }) }).controller.admit(
          req,
          admitDto(bytes, [sig(bytes, 'approver-1')]),
        ),
      ),
    ).toBe(ErrorCode.RELEASE_QUORUM_INSUFFICIENT);
    expect(
      await code(
        harness({ reg: registry({ ADMIT: 2 }) }).controller.admit(
          req,
          admitDto(bytes, [sig(bytes, 'approver-1'), sig(bytes, 'approver-2')]),
        ),
      ),
    ).toBe('ADMITTED');
  });

  it('ignores a forged self-supplied key inside the manifest', async () => {
    const forged = manifest({
      signer_public_key: pairFor('intruder')
        .publicKey.export({ type: 'spki', format: 'pem' })
        .toString(),
      signer_key_id: 'intruder',
    });
    expect(
      await code(
        harness().controller.admit(
          req,
          admitDto(forged, [sig(forged, 'intruder')]),
        ),
      ),
    ).toBe(ErrorCode.RELEASE_KEY_UNKNOWN);
  });

  it('requires the signed bytes exactly', async () => {
    const signedBytes = manifest();
    const tampered = manifest({ enabled_operations: ['finance.fee.collect'] });
    expect(
      await code(
        harness().controller.admit(
          req,
          admitDto(tampered, [sig(signedBytes, 'approver-1')]),
        ),
      ),
    ).toBe(ErrorCode.RELEASE_SIGNATURE_INVALID);
  });

  it.each([
    ['an older generation', { sequence: 3 }],
    ['the same generation', { sequence: 5 }],
    [
      'a newer generation on the wrong predecessor',
      { sequence: 6, predecessor_digest: D('9') },
    ],
  ])(
    'denies sequence replay: %s; the predecessor stays in force',
    async (_l, over) => {
      const bytes = manifest(over);
      const { controller, prisma } = harness();
      expect(
        await code(
          controller.admit(req, admitDto(bytes, [sig(bytes, 'approver-1')])),
        ),
      ).toBe(ErrorCode.RELEASE_SEQUENCE_REPLAY);
      expect(prisma.release_manifests.create).not.toHaveBeenCalled();
    },
  );

  it('denies the wrong environment selector and an expired window', async () => {
    const wrongEnv = manifest({ target_environment: 'production' });
    expect(
      await code(
        harness().controller.admit(
          req,
          admitDto(wrongEnv, [sig(wrongEnv, 'approver-1')]),
        ),
      ),
    ).toBe(ErrorCode.RELEASE_ENV_MISMATCH);
    const expired = manifest({
      not_before: '2020-01-01T00:00:00Z',
      not_after: '2021-01-01T00:00:00Z',
    });
    expect(
      await code(
        harness().controller.admit(
          req,
          admitDto(expired, [sig(expired, 'approver-1')]),
        ),
      ),
    ).toBe(ErrorCode.RELEASE_WINDOW_INVALID);
  });

  it('denies an unauthorized rollback and admits only an authorized emergency lowering', async () => {
    const back = manifest({
      controls: {
        suspendable: true,
        revocable: true,
        rollback_to_digest: D('8'),
      },
    });
    expect(
      await code(
        harness().controller.admit(
          req,
          admitDto(back, [sig(back, 'emergency-1')]),
        ),
      ),
    ).toBe(ErrorCode.RELEASE_ROLLBACK_UNAUTHORIZED);
    expect(
      await code(
        harness({ rollbackTargets: [D('8')] }).controller.admit(
          req,
          admitDto(back, [sig(back, 'approver-1')]),
        ),
      ),
    ).toBe(ErrorCode.RELEASE_ROLLBACK_UNAUTHORIZED);
    expect(
      await code(
        harness({ rollbackTargets: [D('8')] }).controller.admit(
          req,
          admitDto(back, [sig(back, 'emergency-1')]),
        ),
      ),
    ).toBe('ADMITTED');
    const lowerSeq = manifest({
      sequence: 4,
      controls: {
        suspendable: true,
        revocable: true,
        rollback_to_digest: D('8'),
      },
    });
    expect(
      await code(
        harness({ rollbackTargets: [D('8')] }).controller.admit(
          req,
          admitDto(lowerSeq, [sig(lowerSeq, 'emergency-1')]),
        ),
      ),
    ).toBe(ErrorCode.RELEASE_SEQUENCE_REPLAY);
  });

  it('covers key rotation overlap: both keys verify inside the overlap, the retired key fails after it', async () => {
    const bytes = manifest();
    expect(
      await code(
        harness().controller.admit(
          req,
          admitDto(bytes, [sig(bytes, 'rotation-old')]),
        ),
      ),
    ).toBe('ADMITTED');
    expect(
      await code(
        harness().controller.admit(
          req,
          admitDto(bytes, [sig(bytes, 'rotation-new')]),
        ),
      ),
    ).toBe('ADMITTED');
    const later = harness();
    expect(
      await code(
        later.admission.admit(
          PLATFORM,
          admitDto(bytes, [sig(bytes, 'rotation-old')]),
          new Date(NOW + 2 * HOUR),
        ),
      ),
    ).toBe(ErrorCode.RELEASE_KEY_EXPIRED);
  });

  it.each([
    [
      'a squash or fast-forward instead of a two-parent dev -> main merge',
      cleanFacts({ parents: [MAIN_PREV] }),
      'NOT_A_PROMOTION_MERGE',
    ],
    [
      'a merge whose second parent is not the promoted dev head',
      cleanFacts({ parents: [MAIN_PREV, C40('6')] }),
      'NOT_A_PROMOTION_MERGE',
    ],
    [
      'a commit outside protected main',
      cleanFacts({ on_main: false }),
      'NOT_ON_MAIN',
    ],
    [
      'a missing main -> dev reconciliation',
      cleanFacts({ reconciliation: null }),
      'RECONCILIATION_MISSING',
    ],
    [
      'a reconciliation not reachable from dev',
      cleanFacts({
        reconciliation: {
          commit_sha: RECONCILE,
          parents: [DEV_TIP, RELEASE],
          reachable_from_dev: false,
        },
      }),
      'RECONCILIATION_MISSING',
    ],
    [
      'a failed CI receipt',
      cleanFacts({
        ci_receipt: {
          commit_sha: RELEASE,
          run_ref: 'run-1',
          conclusion: 'failure',
        },
      }),
      'CI_RECEIPT_MISSING',
    ],
    [
      'facts for another commit',
      cleanFacts({ commit_sha: C40('7') }),
      'FACTS_MISMATCH',
    ],
  ])(
    'fails provenance admission for %s despite correct binaries and signatures',
    async (_l, facts, defect) => {
      expect(promotionAncestryDefect(RELEASE, 'run-1', facts)).toBe(defect);
      const bytes = manifest();
      expect(
        await code(
          harness({ facts }).controller.admit(
            req,
            admitDto(bytes, [sig(bytes, 'approver-1')]),
          ),
        ),
      ).toBe(ErrorCode.RELEASE_PROVENANCE_BROKEN);
    },
  );

  it('verifies ancestry and CI as independent inputs: no source or a failing source denies', async () => {
    const bytes = manifest();
    expect(
      await code(
        harness({ facts: null }).controller.admit(
          req,
          admitDto(bytes, [sig(bytes, 'approver-1')]),
        ),
      ),
    ).toBe(ErrorCode.RELEASE_PROVENANCE_BROKEN);
    const failing = new AncestryReleaseProvenance({
      facts: () => Promise.reject(new Error('git host down')),
    });
    expect(await failing.verified(RELEASE, 'run-1')).toBe(false);
    expect(
      await new AncestryReleaseProvenance(
        new UnavailableReleaseAncestryFacts(),
      ).verified(RELEASE, 'run-1'),
    ).toBe(false);
  });

  it.each(Object.keys(BINDINGS))(
    'a profile missing its %s binding cannot activate',
    async (binding) => {
      const { [binding as keyof typeof BINDINGS]: _omit, ...rest } = BINDINGS;
      void _omit;
      const bytes = manifest({
        profile: {
          profile_key: 'first-school-portal-v1',
          version: 2,
          bindings: rest,
        },
      });
      expect(
        await code(
          harness().controller.admit(
            req,
            admitDto(bytes, [sig(bytes, 'approver-1')]),
          ),
        ),
      ).toBe(ErrorCode.RELEASE_MANIFEST_INVALID);
    },
  );

  it('keeps exact operation/artifact membership: duplicates are invalid and an admitted manifest enables nothing until active, catalogued and profiled', async () => {
    const dup = manifest({ enabled_operations: ['a.read', 'a.read'] });
    expect(
      await code(
        harness().controller.admit(
          req,
          admitDto(dup, [sig(dup, 'approver-1')]),
        ),
      ),
    ).toBe(ErrorCode.RELEASE_MANIFEST_INVALID);
    const window = {
      not_before: new Date('2020-01-01T00:00:00Z'),
      not_after: new Date('2099-01-01T00:00:00Z'),
    };
    const inputs = (state: string, catalogue: string[]) => ({
      activeManifest: { state, enabled_operations: ['a.read'], ...window },
      catalogueOperations: catalogue,
      profileEnabledOperations: ['a.read'],
      authorityAvailable: true,
    });
    expect(
      admitReleaseOperation(
        'a.read',
        inputs('ADMITTED', ['a.read']),
        new Date(),
      ),
    ).toMatchObject({ admitted: false, code: 'RELEASE.OPERATION.DISABLED' });
    expect(
      admitReleaseOperation('a.read', inputs('ACTIVE', []), new Date()),
    ).toMatchObject({ admitted: false });
    expect(
      admitReleaseOperation('a.read', inputs('ACTIVE', ['a.read']), new Date()),
    ).toEqual({ admitted: true });
  });

  it('bootstrap loads the pinned registry without any business profile; unknown key, insufficient quorum and older generation each deny', async () => {
    expect(Object.isFrozen(PINNED_RELEASE_TRUST_REGISTRY)).toBe(true);
    const bytes = manifest();
    const boot = harness({ reg: PINNED_RELEASE_TRUST_REGISTRY, head: null });
    const first = manifest({ sequence: 1, predecessor_digest: null });
    expect(
      await code(
        boot.controller.admit(req, admitDto(first, [sig(first, 'approver-1')])),
      ),
    ).toBe(ErrorCode.RELEASE_KEY_UNKNOWN);
    expect(boot.prisma.profile_cells.findFirst).not.toHaveBeenCalled();
    expect(boot.prisma.cohort_members.findFirst).not.toHaveBeenCalled();
    expect(
      await code(
        harness({ reg: registry({ ADMIT: 2 }) }).controller.admit(
          req,
          admitDto(bytes, [sig(bytes, 'approver-1')]),
        ),
      ),
    ).toBe(ErrorCode.RELEASE_QUORUM_INSUFFICIENT);
    const older = manifest({ sequence: 2 });
    expect(
      await code(
        harness().controller.admit(
          req,
          admitDto(older, [sig(older, 'approver-1')]),
        ),
      ),
    ).toBe(ErrorCode.RELEASE_SEQUENCE_REPLAY);
  });

  it('activates only under the promoter role; a signer role label never authorizes a transition', async () => {
    const { controller, prisma } = harness();
    prisma.release_manifests.findFirst.mockResolvedValue({
      id: 'm',
      state: 'ADMITTED',
      manifest_digest: D('a'),
      cohort_key: 'first-school',
      environment: 'staging',
    });
    const intent = 'activate-1';
    const payload = transitionPayload(D('a'), 'ADMITTED', 'ACTIVE', intent);
    const dto = (key: string) => ({
      intent_id: intent,
      target_state: 'ACTIVE' as const,
      expected_state: 'ADMITTED' as const,
      signatures: [sig(payload, key)],
    });
    expect(
      await code(controller.transition(req, { id: 'm' }, dto('approver-1'))),
    ).toBe(ErrorCode.RELEASE_QUORUM_INSUFFICIENT);
    expect(
      await code(controller.transition(req, { id: 'm' }, dto('promoter-1'))),
    ).toBe('ADMITTED');
    const calls = prisma.manifest_transitions.create.mock.calls;
    expect(calls[calls.length - 1][0].data).toMatchObject({
      from_state: 'ADMITTED',
      to_state: 'ACTIVE',
    });
  });

  it('the platform read shows state, transition receipts and verification-failure reason codes, never bytes or signatures', async () => {
    const { controller, prisma } = harness();
    prisma.release_manifests.findMany.mockResolvedValue([
      { id: 'm1', sequence: 6, state: 'ACTIVE', manifest_digest: D('a') },
    ]);
    prisma.manifest_transitions.findMany.mockResolvedValue([
      {
        manifest_id: 'm1',
        from_state: null,
        to_state: 'ADMITTED',
        receipt_digest: D('a'),
        created_at: new Date(1),
      },
      {
        manifest_id: 'm1',
        from_state: 'ADMITTED',
        to_state: 'ACTIVE',
        receipt_digest: D('b'),
        created_at: new Date(2),
      },
    ]);
    prisma.control_plane_audit_facts.findMany.mockResolvedValue([
      {
        action: 'release.manifest.refused',
        outcome_code: ErrorCode.RELEASE_PROVENANCE_BROKEN,
        created_at: new Date(3),
      },
    ]);
    const page = await controller.manifests(req, { limit: 100 });
    expect(page.items[0].transitions.map((t) => t.to_state)).toEqual([
      'ADMITTED',
      'ACTIVE',
    ]);
    expect(page.verification_failures[0].outcome_code).toBe(
      ErrorCode.RELEASE_PROVENANCE_BROKEN,
    );
    expect(prisma.manifest_transitions.findMany.mock.calls[0][0]).toMatchObject(
      { where: { manifest_id: { in: ['m1'] } }, take: 500 },
    );
    expect(
      prisma.control_plane_audit_facts.findMany.mock.calls[0][0].take,
    ).toBe(20);
    expect(
      prisma.release_manifests.findMany.mock.calls[0][0].select,
    ).not.toHaveProperty('manifest_bytes');
  });

  it('denies every control-plane operation without its exact platform capability', async () => {
    const { controller, prisma } = harness({ granted: [] });
    const bytes = manifest();
    expect(
      await code(
        controller.admit(req, admitDto(bytes, [sig(bytes, 'approver-1')])),
      ),
    ).toBe(ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED);
    expect(await code(controller.manifests(req, {}))).toBe(
      ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
    );
    expect(await code(controller.cohorts(req, {}))).toBe(
      ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
    );
    expect(prisma.release_manifests.findFirst).not.toHaveBeenCalled();
  });
});
