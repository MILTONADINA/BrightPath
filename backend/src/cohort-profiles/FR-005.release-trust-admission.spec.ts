import { generateKeyPairSync, sign } from 'crypto';
import { ErrorCode } from '../common/errors/error-codes';
import {
  PINNED_RELEASE_TRUST_REGISTRY,
  type ReleaseTrustRegistry,
} from '../common/release-trust-registry';
import { ReleaseManifestAdmissionService } from './release-manifest-admission.service';
import { ReleaseManifestTransitionService } from './release-manifest-transition.service';
import { transitionPayload } from './release-transition.helper';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

/** Feature 08 FR-005 (BP-RELEASE-TRUST-001, BP-BLUEPRINT-0384-R02-AC-001): admission and transitions. */
const NOW = new Date('2026-11-10T12:00:00Z');
const D = (c: string) => c.repeat(64);
const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const pem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
const key = (
  roles: ('release_approver' | 'promoter' | 'emergency_disable')[],
) => ({
  key_id: 'k1',
  algorithm: 'ed25519' as const,
  public_key_pem: pem,
  roles,
  valid_from: '2026-01-01T00:00:00Z',
  valid_until: '2027-01-01T00:00:00Z',
  revoked_at: null,
});
const registry = (roles: Parameters<typeof key>[0]): ReleaseTrustRegistry => ({
  ...PINNED_RELEASE_TRUST_REGISTRY,
  registry_version: 1,
  keys: [key(roles)],
});
const bytes = JSON.stringify({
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
const signed = (payload: string) => [
  {
    key_id: 'k1',
    algorithm: 'ed25519',
    signature: sign(null, Buffer.from(payload), privateKey).toString('base64'),
  },
];
const provenance = (ok: boolean) => ({
  verified: jest.fn().mockResolvedValue(ok),
});

describe('FR-005 release trust admission', () => {
  const env = process.env.BRIGHTPATH_RELEASE_ENVIRONMENT;
  beforeEach(() => {
    process.env.BRIGHTPATH_RELEASE_ENVIRONMENT = 'staging';
  });
  afterAll(() => {
    if (env === undefined) delete process.env.BRIGHTPATH_RELEASE_ENVIRONMENT;
    else process.env.BRIGHTPATH_RELEASE_ENVIRONMENT = env;
  });

  it('bootstrap with the pinned registry denies admission (KEY_UNKNOWN) and audits the refusal', async () => {
    const prisma = cohortProfilesPrismaDouble();
    const service = new ReleaseManifestAdmissionService(
      { requireOperatorAtEffect: async () => undefined },
      prisma as never,
      PINNED_RELEASE_TRUST_REGISTRY,
      provenance(true),
    );
    await expect(
      service.admit(
        'actor',
        { intent_id: 'i1', manifest: bytes, signatures: signed(bytes) },
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_KEY_UNKNOWN });
    expect(prisma.release_manifests.create).not.toHaveBeenCalled();
    const audit = JSON.stringify(
      prisma.control_plane_audit_facts.create.mock.calls,
    );
    expect(audit).toContain('RELEASE.KEY.UNKNOWN');
    expect(audit).not.toContain('k1');
  });

  it('denies broken provenance even with a valid approver signature', async () => {
    const prisma = cohortProfilesPrismaDouble();
    const service = new ReleaseManifestAdmissionService(
      { requireOperatorAtEffect: async () => undefined },
      prisma as never,
      registry(['release_approver']),
      provenance(false),
    );
    await expect(
      service.admit(
        'a',
        { intent_id: 'i1', manifest: bytes, signatures: signed(bytes) },
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_PROVENANCE_BROKEN });
  });

  it('denies an unconfigured runtime environment', async () => {
    delete process.env.BRIGHTPATH_RELEASE_ENVIRONMENT;
    const service = new ReleaseManifestAdmissionService(
      { requireOperatorAtEffect: async () => undefined },
      cohortProfilesPrismaDouble() as never,
      registry(['release_approver']),
      provenance(true),
    );
    await expect(
      service.admit(
        'a',
        { intent_id: 'i1', manifest: bytes, signatures: signed(bytes) },
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_ENV_MISMATCH });
  });

  it('denies an older monotonic generation than the highest admitted one', async () => {
    const prisma = cohortProfilesPrismaDouble();
    prisma.release_manifests.findFirst.mockResolvedValue({
      sequence: 4,
      manifest_digest: D('a'),
    });
    const service = new ReleaseManifestAdmissionService(
      { requireOperatorAtEffect: async () => undefined },
      prisma as never,
      registry(['release_approver']),
      provenance(true),
    );
    await expect(
      service.admit(
        'a',
        { intent_id: 'i1', manifest: bytes, signatures: signed(bytes) },
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_SEQUENCE_REPLAY });
  });

  it('admits a verified manifest with its transition and audit fact in one transaction', async () => {
    const prisma = cohortProfilesPrismaDouble();
    prisma.release_manifests.create.mockResolvedValue({ id: 'm-1' });
    const service = new ReleaseManifestAdmissionService(
      { requireOperatorAtEffect: async () => undefined },
      prisma as never,
      registry(['release_approver']),
      provenance(true),
    );
    await service.admit(
      'a',
      { intent_id: 'i1', manifest: bytes, signatures: signed(bytes) },
      NOW,
    );
    expect(prisma.release_manifests.create.mock.calls[0][0].data).toMatchObject(
      {
        environment: 'staging',
        sequence: 1,
        state: 'ADMITTED',
      },
    );
    expect(prisma.manifest_transitions.create).toHaveBeenCalledTimes(1);
    expect(prisma.control_plane_audit_facts.create).toHaveBeenCalledTimes(1);
  });

  it('activates only under the promoter quorum and compare-and-sets on state', async () => {
    const prisma = cohortProfilesPrismaDouble();
    const manifest = {
      id: 'm-1',
      state: 'ADMITTED',
      manifest_digest: D('9'),
      cohort_key: 'c',
      environment: 'staging',
    };
    prisma.release_manifests.findFirst.mockResolvedValue(manifest);
    prisma.manifest_transitions.create.mockResolvedValue({ id: 't-1' });
    const payload = transitionPayload(D('9'), 'ADMITTED', 'ACTIVE', 't1');
    const dto = {
      intent_id: 't1',
      target_state: 'ACTIVE' as const,
      expected_state: 'ADMITTED' as const,
      signatures: signed(payload),
    };
    await expect(
      new ReleaseManifestTransitionService(
        { requireOperatorAtEffect: async () => undefined },
        prisma as never,
        registry(['release_approver']),
      ).transition('a', 'm-1', dto, NOW),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_QUORUM_INSUFFICIENT });
    const service = new ReleaseManifestTransitionService(
      { requireOperatorAtEffect: async () => undefined },
      prisma as never,
      registry(['promoter']),
    );
    await expect(service.transition('a', 'm-1', dto, NOW)).resolves.toEqual({
      id: 't-1',
    });
    prisma.release_manifests.updateMany.mockResolvedValueOnce({ count: 0 });
    // The quorum signs the exact transition payload, intent id included, so a
    // second intent carries its own valid signatures and reaches the CAS.
    const second = transitionPayload(D('9'), 'ADMITTED', 'ACTIVE', 't2');
    await expect(
      service.transition(
        'a',
        'm-1',
        { ...dto, intent_id: 't2', signatures: signed(second) },
        NOW,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_TRANSITION_CONFLICT,
    });
  });

  it('refuses a stale expected state and an edge outside the state machine', async () => {
    const prisma = cohortProfilesPrismaDouble();
    prisma.release_manifests.findFirst.mockResolvedValue({
      id: 'm-1',
      state: 'REVOKED',
      manifest_digest: D('9'),
      cohort_key: 'c',
      environment: 'staging',
    });
    const service = new ReleaseManifestTransitionService(
      { requireOperatorAtEffect: async () => undefined },
      prisma as never,
      registry(['promoter']),
    );
    await expect(
      service.transition(
        'a',
        'm-1',
        {
          intent_id: 't',
          target_state: 'ACTIVE',
          expected_state: 'ADMITTED',
          signatures: [],
        },
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_TRANSITION_CONFLICT });
    await expect(
      service.transition(
        'a',
        'm-1',
        {
          intent_id: 't',
          target_state: 'ACTIVE',
          expected_state: 'REVOKED',
          signatures: [],
        },
        NOW,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_TRANSITION_NOT_PERMITTED,
    });
  });
});
