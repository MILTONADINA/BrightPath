import { Prisma } from '@prisma/client';
import { ReleaseManifestAdmissionService } from './release-manifest-admission.service';
import { requestDigest } from './cohort-profiles-schema';
import {
  parseManifest,
  verifyReleaseManifest,
} from '../common/release-manifest-verifier';
import { releaseEnvironment } from './release-environment';

jest.mock('../common/release-manifest-verifier', () => ({
  parseManifest: jest.fn(),
  verifyReleaseManifest: jest.fn(),
}));
jest.mock('./release-environment', () => ({
  ...jest.requireActual('./release-environment'),
  releaseEnvironment: jest.fn(),
}));
jest.mock('./control-plane-audit.helper', () => ({
  writeControlAudit: jest.fn().mockResolvedValue(undefined),
}));

const NOW = new Date('2026-06-01T00:00:00Z');
const dto = {
  intent_id: 'i1',
  manifest: '{"m":1}',
  signatures: [{ signature: 's' }],
} as never;
const digest = requestDigest('release.manifest.admit', {
  ...(dto as object),
  actorId: 'actor',
});
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });
const manifest = {
  sequence: 5,
  predecessor_digest: 'pd',
  cohort_key: 'ck',
  profile: { profile_key: 'p', version: 1 },
  not_before: '2026-01-01T00:00:00Z',
  not_after: '2027-01-01T00:00:00Z',
  enabled_operations: ['op.a'],
};

function setup() {
  const tx = {
    release_manifests: { create: jest.fn() },
    manifest_transitions: { create: jest.fn().mockResolvedValue({ id: 'tr' }) },
  };
  const prisma = {
    release_manifests: {
      findUnique: jest.fn().mockResolvedValue(null),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const provenance = { verified: jest.fn().mockResolvedValue(true) };
  return {
    tx,
    prisma,
    provenance,
    svc: new ReleaseManifestAdmissionService(
      prisma as never,
      {} as never,
      provenance as never,
    ),
  };
}
const audit = () =>
  jest.requireMock('./control-plane-audit.helper')
    .writeControlAudit as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  (releaseEnvironment as jest.Mock).mockReturnValue('staging');
  (parseManifest as jest.Mock).mockReturnValue({
    controls: { rollback_to_digest: null },
    provenance: { commit_sha: 'sha', ci_run_ref: 'ci' },
  });
  (verifyReleaseManifest as jest.Mock).mockReturnValue({
    ok: true,
    digest: 'md',
    manifest,
  });
});

describe('ReleaseManifestAdmissionService.admit', () => {
  it('replays an identical admission and refuses a different request under the intent', async () => {
    const { prisma, svc } = setup();
    prisma.release_manifests.findUnique.mockResolvedValue({
      id: 'rm1',
      request_digest: digest,
    });
    await expect(svc.admit('actor', dto, NOW)).resolves.toMatchObject({
      id: 'rm1',
    });
    expect(prisma.release_manifests.findFirst).not.toHaveBeenCalled();
    prisma.release_manifests.findUnique.mockResolvedValue({
      id: 'rm1',
      request_digest: 'other',
    });
    await expect(svc.admit('actor', dto, NOW)).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
    // The same intent and content from another person is refused.
    prisma.release_manifests.findUnique.mockResolvedValue({
      id: 'rm1',
      request_digest: digest,
    });
    await expect(svc.admit('someone-else', dto, NOW)).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
  });

  it('refuses and audits when the release environment is unconfigured', async () => {
    const { prisma, svc } = setup();
    (releaseEnvironment as jest.Mock).mockReturnValue(
      jest.requireActual('./release-environment')
        .UNCONFIGURED_RELEASE_ENVIRONMENT,
    );
    await expect(svc.admit('actor', dto, NOW)).rejects.toBeDefined();
    expect(audit().mock.calls[0][1]).toMatchObject({
      action: 'release.manifest.refused',
      actor_id: 'actor',
      resource_id: null,
    });
    expect(prisma.release_manifests.findFirst).not.toHaveBeenCalled();
  });

  it('a rollback must target a digest this environment has admitted', async () => {
    const { prisma, svc } = setup();
    (parseManifest as jest.Mock).mockReturnValue({
      controls: { rollback_to_digest: 'old' },
      provenance: { commit_sha: 's', ci_run_ref: 'c' },
    });
    prisma.release_manifests.findFirst.mockResolvedValue(null);
    await expect(svc.admit('actor', dto, NOW)).rejects.toBeDefined();
    expect(prisma.release_manifests.findFirst.mock.calls[1][0].where).toEqual({
      environment: 'staging',
      manifest_digest: 'old',
    });
    expect(verifyReleaseManifest).not.toHaveBeenCalled();
  });

  it('verifies against the head predecessor and provenance, refusing an unverified manifest', async () => {
    const { prisma, provenance, svc } = setup();
    prisma.release_manifests.findFirst.mockResolvedValue({
      sequence: 4,
      manifest_digest: 'headd',
    });
    (verifyReleaseManifest as jest.Mock).mockReturnValue({
      ok: false,
      code: 'SIGNATURE_INVALID',
    });
    await expect(svc.admit('actor', dto, NOW)).rejects.toBeDefined();
    expect(provenance.verified).toHaveBeenCalledWith('sha', 'ci');
    expect((verifyReleaseManifest as jest.Mock).mock.calls[0][3]).toEqual({
      environment: 'staging',
      now: NOW,
      predecessor: { sequence: 4, digest: 'headd' },
      provenanceVerified: true,
    });
  });

  it('an unparseable manifest is never provenance-verified', async () => {
    const { provenance, svc } = setup();
    (parseManifest as jest.Mock).mockReturnValue(null);
    (verifyReleaseManifest as jest.Mock).mockReturnValue({
      ok: false,
      code: 'MANIFEST_MALFORMED',
    });
    await expect(svc.admit('actor', dto, NOW)).rejects.toBeDefined();
    expect(provenance.verified).not.toHaveBeenCalled();
    expect((verifyReleaseManifest as jest.Mock).mock.calls[0][3]).toMatchObject(
      { predecessor: null, provenanceVerified: false },
    );
  });

  it('admits as ADMITTED with its first transition and audit in one transaction', async () => {
    const { tx, svc } = setup();
    tx.release_manifests.create.mockResolvedValue({ id: 'rm9' });
    await expect(svc.admit('actor', dto, NOW)).resolves.toEqual({ id: 'rm9' });
    expect(tx.release_manifests.create.mock.calls[0][0].data).toMatchObject({
      environment: 'staging',
      sequence: 5,
      manifest_digest: 'md',
      predecessor_digest: 'pd',
      cohort_key: 'ck',
      profile_key: 'p',
      state: 'ADMITTED',
      intent_id: 'i1',
      request_digest: digest,
      admitted_by: 'actor',
      enabled_operations: ['op.a'],
    });
    expect(tx.manifest_transitions.create.mock.calls[0][0].data).toMatchObject({
      manifest_id: 'rm9',
      from_state: null,
      to_state: 'ADMITTED',
      intent_id: 'admit:i1',
    });
    expect(audit().mock.calls[0][1]).toMatchObject({
      action: 'release.manifest.admitted',
      details: { sequence: 5 },
    });
  });

  it('on a unique race returns the winner, refuses a different one, treats a lost sequence as replay, rethrows others', async () => {
    const { tx, prisma, svc } = setup();
    tx.release_manifests.create.mockRejectedValue(unique());
    prisma.release_manifests.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'win', request_digest: digest });
    await expect(svc.admit('actor', dto, NOW)).resolves.toMatchObject({
      id: 'win',
    });
    prisma.release_manifests.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'win', request_digest: 'other' });
    await expect(svc.admit('actor', dto, NOW)).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
    prisma.release_manifests.findUnique.mockResolvedValue(null);
    await expect(svc.admit('actor', dto, NOW)).rejects.toBeDefined();
    expect(audit().mock.calls.at(-1)?.[1]).toMatchObject({
      action: 'release.manifest.refused',
    });
    const boom = new Error('boom');
    tx.release_manifests.create.mockRejectedValue(boom);
    await expect(svc.admit('actor', dto, NOW)).rejects.toBe(boom);
  });
});
