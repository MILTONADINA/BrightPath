import { ReleaseAuthorityStore } from './release-authority-store.service';
import { readCohortAssignments } from './release-authority-cohort-read.helper';
import {
  databaseNow,
  runTransition,
} from './release-authority-store-transition.helper';

jest.mock('./release-authority-cohort-read.helper', () => ({
  readCohortAssignments: jest.fn(),
}));
jest.mock('./release-authority-store-transition.helper', () => ({
  commitTransition: jest.fn(),
  databaseNow: jest.fn(),
  lookupTransition: jest.fn(),
  runTransition: jest.fn(),
}));
jest.mock('./release-authority-transition.helper', () => ({
  isPreCommitFailure: jest.fn(),
  transitionRequestDigest: jest.fn(() => 'digest-1'),
}));

const NOW = new Date('2026-06-01T00:00:00Z');
const req = { intent_id: 'i1' } as never;

function store(over: Record<string, unknown> = {}) {
  const prisma = {
    release_authority_fences: { findUnique: jest.fn() },
    $transaction: jest.fn(),
    ...over,
  };
  return { prisma, store: new ReleaseAuthorityStore(prisma as never) };
}

describe('ReleaseAuthorityStore reads', () => {
  beforeEach(() => jest.clearAllMocks());

  it('builds selectable manifests only for live, valid activations', async () => {
    (databaseNow as jest.Mock).mockResolvedValue(NOW);
    const from = new Date('2026-05-01T00:00:00Z');
    const to = new Date('2026-07-01T00:00:00Z');
    const tx = {
      release_authority_fences: {
        findUnique: jest.fn().mockResolvedValue({ generation: 7n }),
      },
      release_authority_activations: {
        findMany: jest.fn().mockResolvedValue([
          { manifest_digest: 'd1', target_key: 'tk', state: 'ENABLED' },
          { manifest_digest: 'd2', target_key: 'tk', state: 'STAGED' },
          { manifest_digest: 'd3', target_key: 'tk', state: 'BOGUS' },
          { manifest_digest: 'd4', target_key: 'tk', state: 'ENABLED' },
        ]),
      },
      release_authority_manifests: {
        findMany: jest.fn().mockResolvedValue([
          {
            manifest_digest: 'd1',
            cohort_id: null,
            cohort_revision: null,
            effective_from: from,
            effective_to: to,
            enabled_operations: ['op'],
            sequence: 3n,
            policy_digest: 'pd',
            artifact_manifest_digest: null,
            manifest_bytes: 'b1',
          },
          {
            manifest_digest: 'd2',
            cohort_id: 'c1',
            cohort_revision: 2,
            effective_from: from,
            effective_to: to,
            enabled_operations: [],
            sequence: null,
            policy_digest: 'pd',
            artifact_manifest_digest: 'art',
            manifest_bytes: 'b2',
          },
          {
            manifest_digest: 'd3',
            effective_from: from,
            effective_to: to,
          },
        ]),
      },
    };
    const { store: s, prisma } = store({
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    });
    const snap = await s.snapshot('tk');
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(snap.generation).toBe(7n);
    expect(snap.now).toBe(NOW);
    expect(snap.manifests.map((m) => m.manifest_digest)).toEqual(['d1', 'd2']);
    expect(snap.manifests[0]).toMatchObject({
      state: 'ENABLED',
      cohort: null,
      sequence: 3,
      artifact_manifest_digest: '',
    });
    expect(snap.manifests[1]).toMatchObject({
      state: 'STAGED',
      cohort: { cohort_id: 'c1', revision: 2 },
      sequence: 0,
    });
  });

  it('delegates cohort reads and reads the fence generation', async () => {
    (readCohortAssignments as jest.Mock).mockResolvedValue(['a']);
    const { store: s, prisma } = store();
    await expect(s.cohortAssignments('tk', 't1', null)).resolves.toEqual(['a']);
    expect(readCohortAssignments).toHaveBeenCalledWith(
      prisma,
      'tk',
      't1',
      null,
    );
    prisma.release_authority_fences.findUnique
      .mockResolvedValueOnce({ generation: 9n })
      .mockResolvedValueOnce(null);
    await expect(s.generation('tk')).resolves.toBe(9n);
    await expect(s.generation('tk')).resolves.toBe(0n);
    expect(prisma.release_authority_fences.findUnique).toHaveBeenCalledWith({
      where: { target_key: 'tk' },
    });
  });
});

describe('ReleaseAuthorityStore.transition', () => {
  beforeEach(() => jest.clearAllMocks());

  it('delegates to runTransition with the policy, contract and step-up consumer', async () => {
    (runTransition as jest.Mock).mockResolvedValue({ outcome: 'REPLAYED' });
    const { store: s, prisma } = store();
    const consume = jest.fn();
    await expect(s.transition(req, null, undefined, consume)).resolves.toEqual({
      outcome: 'REPLAYED',
    });
    expect(runTransition).toHaveBeenCalledWith(
      prisma,
      req,
      null,
      undefined,
      consume,
    );
  });
});
