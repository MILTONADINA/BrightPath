import { generateKeyPairSync, sign } from 'crypto';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { PINNED_RELEASE_TRUST_REGISTRY } from '../common/release-trust-registry';
import {
  SHAPE_NOW,
  cohortShapeWorld,
} from './cohort-profiles-shape.spec-helper';
import { CohortProfileReleaseControlController } from './release-control.controller';
import { ReleaseControlReadService } from './release-control-read.service';
import { ReleaseManifestAdmissionService } from './release-manifest-admission.service';
import { ReleaseManifestTransitionService } from './release-manifest-transition.service';
import { transitionPayload } from './release-transition.helper';

/**
 * INV-CONTRACT-023: manifest admission, manifest transition and the two
 * keyset reads publish what their services return.
 */
const D = (c: string) => c.repeat(64);
const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const registry = {
  ...PINNED_RELEASE_TRUST_REGISTRY,
  registry_version: 1,
  keys: [
    {
      key_id: 'k1',
      algorithm: 'ed25519' as const,
      public_key_pem: publicKey
        .export({ type: 'spki', format: 'pem' })
        .toString(),
      roles: ['release_approver' as const],
      valid_from: '2026-01-01T00:00:00Z',
      valid_until: '2027-01-01T00:00:00Z',
      revoked_at: null,
    },
  ],
};
const manifest = JSON.stringify({
  schema_version: 1,
  manifest_id: 'm1',
  sequence: 1,
  predecessor_digest: null,
  not_before: '2026-11-01T00:00:00Z',
  not_after: '2026-12-01T00:00:00Z',
  target_environment: 'staging',
  cohort_key: 'first-school',
  profile: {
    profile_key: 'p1',
    version: 1,
    bindings: {
      jurisdiction: 'j',
      institution: 'i',
      locale: 'en',
      device: 'd',
      identity: 'id',
      provider: 'p',
      journey_data_owner: 'o',
    },
  },
  artifact_set_digest: D('b'),
  operation_catalogue_digest: D('c'),
  dependency_graph_digest: D('d'),
  configuration_digest: D('e'),
  evidence_digest: D('f'),
  issuer: 'release-lane',
  provenance: { commit_sha: '1'.repeat(40), ci_run_ref: 'run-1' },
  controls: { suspendable: true, revocable: true, rollback_to_digest: null },
  enabled_operations: [],
});
const signatures = [
  {
    key_id: 'k1',
    algorithm: 'ed25519',
    signature: sign(null, Buffer.from(manifest), privateKey).toString('base64'),
  },
];

const ID = (n: number) => `${n}`.repeat(8) + '-1111-4111-8111-111111111111';
const listed = (n: number) => ({
  id: ID(n),
  environment: 'staging',
  sequence: n,
  manifest_digest: D(`${n}`),
  predecessor_digest: n === 1 ? null : D(`${n - 1}`),
  cohort_key: 'first-school',
  profile_key: 'p1',
  profile_version: 1,
  state: 'ADMITTED',
  created_at: SHAPE_NOW,
  state_changed_at: SHAPE_NOW,
});

describe('INV-CONTRACT-023 release control responses match their published DTOs', () => {
  const env = process.env.BRIGHTPATH_RELEASE_ENVIRONMENT;
  beforeEach(() => {
    process.env.BRIGHTPATH_RELEASE_ENVIRONMENT = 'staging';
  });
  afterAll(() => {
    if (env === undefined) delete process.env.BRIGHTPATH_RELEASE_ENVIRONMENT;
    else process.env.BRIGHTPATH_RELEASE_ENVIRONMENT = env;
  });

  it('admit: a verified first admission and its replay', async () => {
    const { prisma } = cohortShapeWorld();
    const service = new ReleaseManifestAdmissionService(
      { requireOperatorAtEffect: async () => undefined },
      prisma as never,
      registry,
      { verified: jest.fn().mockResolvedValue(true) },
    );
    const dto = { intent_id: 'i1', manifest, signatures };
    const first = await service.admit('actor-1', dto, SHAPE_NOW);
    const replay = await service.admit('actor-1', dto, SHAPE_NOW);
    expect([first.state, first.predecessor_digest]).toEqual(['ADMITTED', null]);
    expect(
      [first, replay].flatMap((body) =>
        routeResponseMismatches(
          CohortProfileReleaseControlController,
          'admit',
          body,
        ),
      ),
    ).toEqual([]);
  });

  it('transition: a quorum-signed revocation and the replay of its intent', async () => {
    const { raw, prisma } = cohortShapeWorld();
    const manifestDigest = D('7');
    raw.release_manifests.findFirst.mockResolvedValue({
      id: ID(3),
      state: 'ADMITTED',
      manifest_digest: manifestDigest,
      cohort_key: 'first-school',
      environment: 'staging',
    });
    const disabler = generateKeyPairSync('ed25519');
    const service = new ReleaseManifestTransitionService(
      { requireOperatorAtEffect: async () => undefined },
      prisma as never,
      {
        ...registry,
        keys: [
          {
            ...registry.keys[0],
            key_id: 'k2',
            public_key_pem: disabler.publicKey
              .export({ type: 'spki', format: 'pem' })
              .toString(),
            roles: ['emergency_disable' as const],
          },
        ],
      },
    );
    const intent = 'transition-intent-1';
    const payload = transitionPayload(
      manifestDigest,
      'ADMITTED',
      'REVOKED',
      intent,
    );
    const dto = {
      intent_id: intent,
      expected_state: 'ADMITTED' as const,
      target_state: 'REVOKED' as const,
      signatures: [
        {
          key_id: 'k2',
          algorithm: 'ed25519',
          signature: sign(
            null,
            Buffer.from(payload, 'utf8'),
            disabler.privateKey,
          ).toString('base64'),
        },
      ],
    };
    const first = await service.transition('actor-1', ID(3), dto, SHAPE_NOW);
    const replay = await service.transition('actor-1', ID(3), dto, SHAPE_NOW);
    expect([first.from_state, first.to_state]).toEqual(['ADMITTED', 'REVOKED']);
    expect(replay).toEqual(first);
    expect(
      [first, replay].flatMap((body) =>
        routeResponseMismatches(
          CohortProfileReleaseControlController,
          'transition',
          body,
        ),
      ),
    ).toEqual([]);
  });

  it('manifests and cohorts: a full page with a cursor and a last page without one', async () => {
    const { raw, prisma } = cohortShapeWorld();
    raw.release_manifests.findMany
      .mockResolvedValueOnce([listed(2), listed(1)])
      .mockResolvedValueOnce([listed(1)]);
    raw.manifest_transitions.findMany.mockResolvedValue([
      {
        manifest_id: ID(1),
        from_state: null,
        to_state: 'ADMITTED',
        receipt_digest: D('a'),
        created_at: SHAPE_NOW,
      },
      {
        manifest_id: ID(1),
        from_state: 'ADMITTED',
        to_state: 'ACTIVE',
        receipt_digest: D('9'),
        created_at: SHAPE_NOW,
      },
    ]);
    raw.control_plane_audit_facts.findMany.mockResolvedValue([
      {
        action: 'release.manifest.refused',
        outcome_code: 'RELEASE.KEY.UNKNOWN',
        created_at: SHAPE_NOW,
      },
    ]);
    const member = (n: number) => ({
      id: ID(n),
      cohort_key: 'first-school',
      tenant_id: ID(n + 2),
      status: 'ACTIVE',
      created_at: SHAPE_NOW,
    });
    raw.cohort_members.findMany
      .mockResolvedValueOnce([member(1), member(2)])
      .mockResolvedValueOnce([member(1)]);
    const reads = new ReleaseControlReadService(prisma as never);
    const manifests = [
      await reads.manifests({ limit: 1 }),
      await reads.manifests({ limit: 1, cursor: ID(2) }),
    ];
    const cohorts = [
      await reads.cohorts({ limit: 1 }),
      await reads.cohorts({ limit: 1, cursor: ID(1) }),
    ];
    expect(manifests.map((page) => page.next_cursor)).toEqual([ID(2), null]);
    expect(cohorts.map((page) => page.next_cursor)).toEqual([ID(1), null]);
    expect(manifests[1].items[0].transitions).toHaveLength(2);
    const C = CohortProfileReleaseControlController;
    expect([
      ...manifests.flatMap((page) =>
        routeResponseMismatches(C, 'manifests', page),
      ),
      ...cohorts.flatMap((page) => routeResponseMismatches(C, 'cohorts', page)),
    ]).toEqual([]);
  });
});
