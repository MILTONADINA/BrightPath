import {
  handlerRequest,
  injectedPrisma,
} from '../../auth/duty-conflicts/injected-double.spec-helper';
import { SecurityReleaseEvidenceService } from '../../auth/security-release-evidence.service';
import {
  supplyChainEvidenceStates,
  supplyChainPostureFlags,
  enforcementWithSupplyChain,
  type PostureEvidenceRow,
} from '../security-supply-chain-posture.helper';
import { ReleaseEvidenceRecordService } from './release-evidence-record.service';
import {
  ARTIFACT,
  CATALOGUE,
  fakeStore,
  PRODUCER,
  validBody,
} from './release-evidence.spec-helper';

jest.mock(
  '../../common/capabilities/security-keys-supply-chain.capabilities',
  () => ({
    ...jest.requireActual<object>(
      '../../common/capabilities/security-keys-supply-chain.capabilities',
    ),
    holdsSecurityKeysCapability: jest.fn(() => true),
  }),
);

const RUNNING = { artifact_digest: ARTIFACT, catalogue_digest: CATALOGUE };
const NOW = new Date('2026-12-22T12:00:00Z');
const NONE = {
  supply_chain_scans: 'NOT_AVAILABLE',
  build_provenance: 'NOT_AVAILABLE',
  sbom: 'NOT_AVAILABLE',
  security_headers: 'NOT_AVAILABLE',
};

type Row = PostureEvidenceRow & { tree_hash: string };
const row = (id: string, over: Partial<Row> = {}): Row => ({
  id,
  supersedes_id: null,
  artifact_digest: ARTIFACT,
  catalogue_digest: CATALOGUE,
  tree_hash: 'c'.repeat(40),
  surface: 'backend',
  kind: 'SCAN',
  result: 'PASS',
  population_count: 5,
  captured_at: new Date('2026-12-22T10:00:00Z'),
  ...over,
});

const prismaWith = (evidence: () => Promise<Row[]>) =>
  injectedPrisma({
    release_evidence: { findMany: jest.fn(evidence) },
    encryption_key_versions: { findMany: jest.fn().mockResolvedValue([]) },
  });

describe('posture shows only evidence in force (FR-025)', () => {
  it('AC4 no record is NOT_AVAILABLE for every control, never a pass', async () => {
    expect(supplyChainEvidenceStates(RUNNING, [], NOW)).toEqual(NONE);
    const flags = await supplyChainPostureFlags(
      await prismaWith(async () => []),
      RUNNING,
      NOW,
    );
    expect(Object.values(flags)).not.toContain(true);
  });

  it('AC4 an unknown running artifact or an unreadable table is NOT_AVAILABLE', async () => {
    expect(supplyChainEvidenceStates(null, [row('1')], NOW)).toEqual(NONE);
    const flags = await supplyChainPostureFlags(
      await prismaWith(async () =>
        Promise.reject(new Error('relation missing')),
      ),
      RUNNING,
      NOW,
    );
    expect(Object.values(flags)).not.toContain(true);
  });

  it('AC4 a superseded PASS never counts, whatever the row order', () => {
    const rows = [row('1'), row('2', { result: 'FAIL', supersedes_id: '1' })];
    expect(
      supplyChainEvidenceStates(RUNNING, rows, NOW).supply_chain_scans,
    ).toBe('FAIL');
  });

  it('AC4 a superseded FAIL is replaced by its correction', () => {
    const rows = [
      row('1', { result: 'FAIL' }),
      row('2', { supersedes_id: '1' }),
    ];
    expect(
      supplyChainEvidenceStates(RUNNING, rows, NOW).supply_chain_scans,
    ).toBe('PASS');
  });

  it('AC4 a PASS over an empty population is a FAIL', () => {
    expect(
      supplyChainEvidenceStates(
        RUNNING,
        [row('1', { population_count: 0 })],
        NOW,
      ).supply_chain_scans,
    ).toBe('FAIL');
  });

  it('AC4 the settings note tells a failing check from no evidence', async () => {
    const view = await enforcementWithSupplyChain(
      await prismaWith(async () => [row('1', { result: 'FAIL' })]),
      RUNNING,
      NOW,
    );
    const [scans, provenance] = view.supply_chain?.notes ?? [];
    expect(scans).toBe(
      'Release evidence in force for the running artifact records a failed or empty security scan.',
    );
    expect(provenance).toBe(
      'No current passing provenance evidence exists for the running artifact.',
    );
  });

  it('AC4 the reader asks the database for the lineage it filters on', async () => {
    const prisma = await prismaWith(async () => []);
    await supplyChainPostureFlags(prisma, RUNNING, NOW);
    expect(prisma.release_evidence.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({ id: true, supersedes_id: true }),
      }),
    );
  });
});

describe('what the producer records is what the readers show (FR-023, FR-025)', () => {
  const req = handlerRequest({ user: { sub: 'op', tenant_id: 't' } });

  it('AC4 a recorded PASS is shown and its recorded correction replaces it', async () => {
    const store = await fakeStore();
    const producer = new ReleaseEvidenceRecordService(store.prisma, {
      authorise: async () => PRODUCER,
    });
    const reader = await injectedPrisma({
      release_evidence: store.prisma.release_evidence,
      encryption_key_versions: { findMany: jest.fn().mockResolvedValue([]) },
    });
    const deployment = new SecurityReleaseEvidenceService(store.prisma);

    const first = await producer.record(req, {
      ...validBody(),
      kind: 'DEPLOYMENT',
    });
    await producer.record(req, {
      ...validBody(),
      intent_id: '22222222-2222-4222-8222-222222222222',
    });
    expect(
      (await supplyChainPostureFlags(reader, RUNNING, NOW)).supply_chain_scans,
    ).toBe(true);
    await expect(
      deployment.latest(req, { surface: 'backend' }),
    ).resolves.toMatchObject({ verified_artifact_digest: ARTIFACT });

    await producer.record(req, {
      ...validBody(),
      intent_id: '33333333-3333-4333-8333-333333333333',
      kind: 'DEPLOYMENT',
      result: 'FAIL',
      supersedes_id: first.id,
    });
    await expect(
      deployment.latest(req, { surface: 'backend' }),
    ).resolves.toMatchObject({ verified_artifact_digest: null });
  });
});

describe('the evidence endpoint shows only evidence in force (FR-025)', () => {
  const req = handlerRequest({ user: { sub: 'op', tenant_id: 't' } });
  const latest = async (rows: Row[]) =>
    new SecurityReleaseEvidenceService(
      await prismaWith(async () => rows),
    ).latest(req, { surface: 'backend' });
  const at = (hour: number) =>
    new Date(`2026-12-22T${String(hour).padStart(2, '0')}:00:00Z`);

  it('AC4 no record is the explicit not-available answer', async () => {
    await expect(latest([])).rejects.toMatchObject({
      code: 'SECURITY.EVIDENCE.MISSING',
    });
  });

  it('AC4 a corrected deployment PASS no longer verifies the digest', async () => {
    const out = await latest([
      row('2', {
        kind: 'DEPLOYMENT',
        result: 'FAIL',
        supersedes_id: '1',
        captured_at: at(11),
      }),
      row('1', { kind: 'DEPLOYMENT', captured_at: at(10) }),
    ]);
    expect(out.verified_artifact_digest).toBeNull();
    expect(out.evidence.map((e) => e.result)).toEqual(['FAIL']);
  });

  it('AC4 a superseded record is not listed', async () => {
    const out = await latest([
      row('1', { kind: 'DEPLOYMENT', captured_at: at(10) }),
      row('2', { captured_at: at(10) }),
      row('3', { result: 'FAIL', supersedes_id: '2', captured_at: at(10) }),
    ]);
    expect(out.evidence.find((e) => e.kind === 'SCAN')?.result).toBe('FAIL');
  });

  it('AC4 correcting an older artifact does not make it the newest artifact', async () => {
    const old = 'f'.repeat(64);
    const out = await latest([
      row('3', {
        artifact_digest: old,
        kind: 'DEPLOYMENT',
        supersedes_id: '1',
        captured_at: at(12),
      }),
      row('2', { kind: 'DEPLOYMENT', captured_at: at(11) }),
      row('1', {
        artifact_digest: old,
        kind: 'DEPLOYMENT',
        captured_at: at(10),
      }),
    ]);
    expect(out.verified_artifact_digest).toBe(ARTIFACT);
  });
});
