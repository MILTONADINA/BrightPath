import { KEY_PURPOSES } from '../common/graph-security-keys-supply-chain-policy-helper';
import {
  buildEnforcement,
  NO_SUPPLY_CHAIN_EVIDENCE,
} from './security-enforcement';
import {
  enforcementWithSupplyChain,
  evidenceFlags,
  keyVersioningFlag,
  supplyChainPostureFlags,
  type PostureEvidenceRow,
} from './security-supply-chain-posture.helper';

const DIGEST = 'a'.repeat(64);
const OTHER = 'c'.repeat(64);
const CATALOGUE = 'b'.repeat(64);
const RUNNING = { artifact_digest: DIGEST, catalogue_digest: CATALOGUE };
const NOW = new Date('2026-11-12T12:00:00Z');

const row = (over: Partial<PostureEvidenceRow> = {}): PostureEvidenceRow => ({
  artifact_digest: DIGEST,
  catalogue_digest: CATALOGUE,
  surface: 'backend',
  kind: 'SCAN',
  result: 'PASS',
  population_count: 10,
  captured_at: new Date('2026-11-12T10:00:00Z'),
  ...over,
});
const allKinds = (over: Partial<PostureEvidenceRow> = {}) =>
  ['SCAN', 'PROVENANCE', 'SBOM', 'HEADERS'].map((kind) =>
    row({ kind, ...over }),
  );
const oneActiveEach = () =>
  KEY_PURPOSES.map((purpose) => ({ purpose, state: 'ACTIVE' }));

function prismaWith(
  evidence: PostureEvidenceRow[],
  keys: Array<{ purpose: string; state: string }>,
) {
  return {
    release_evidence: { findMany: jest.fn().mockResolvedValue(evidence) },
    encryption_key_versions: { findMany: jest.fn().mockResolvedValue(keys) },
  } as any;
}

describe('security supply-chain posture (US-80.3, US-80.4)', () => {
  it('US-80.3 never reports a supply-chain control as enforced without current scan evidence', async () => {
    const prisma = prismaWith(
      allKinds().filter((r) => r.kind !== 'SCAN'),
      oneActiveEach(),
    );
    const flags = await supplyChainPostureFlags(prisma, RUNNING, NOW);
    expect(flags.supply_chain_scans).toBe(false);
    expect(evidenceFlags(RUNNING, [], NOW)).toEqual({
      supply_chain_scans: false,
      build_provenance: false,
      sbom: false,
      security_headers: false,
    });
  });

  it('US-80.3 a failing scan is false', () => {
    expect(
      evidenceFlags(RUNNING, [row({ result: 'FAIL' })], NOW).supply_chain_scans,
    ).toBe(false);
  });

  it('US-80.3 a zero scanned population is itself a failure', () => {
    expect(
      evidenceFlags(RUNNING, [row({ population_count: 0 })], NOW)
        .supply_chain_scans,
    ).toBe(false);
  });

  it('US-80.3 a newer FAIL supersedes an older PASS for the same artifact', () => {
    const rows = [
      row({ result: 'PASS', captured_at: new Date('2026-11-12T08:00:00Z') }),
      row({ result: 'FAIL', captured_at: new Date('2026-11-12T09:00:00Z') }),
    ];
    expect(evidenceFlags(RUNNING, rows, NOW).supply_chain_scans).toBe(false);
  });

  it('US-80.3 future-dated evidence is not current evidence', () => {
    expect(
      evidenceFlags(
        RUNNING,
        [row({ captured_at: new Date('2026-11-13T00:00:00Z') })],
        NOW,
      ).supply_chain_scans,
    ).toBe(false);
  });

  it('US-80.3 passing populated evidence for the running artifact reports every control true', async () => {
    const prisma = prismaWith(allKinds(), oneActiveEach());
    const view = await enforcementWithSupplyChain(prisma, RUNNING, NOW);
    expect(view.supply_chain).toMatchObject({
      supply_chain_scans: true,
      build_provenance: true,
      sbom: true,
      security_headers: true,
      key_versioning: true,
    });
    expect(view.supply_chain?.notes).toHaveLength(5);
  });

  it('US-80.4 wrong-artifact evidence (a rebuilt artifact) never counts', () => {
    const flags = evidenceFlags(
      RUNNING,
      allKinds({ artifact_digest: OTHER }),
      NOW,
    );
    expect(Object.values(flags).every((v) => v === false)).toBe(true);
    const wrongCatalogue = evidenceFlags(
      RUNNING,
      allKinds({ catalogue_digest: OTHER }),
      NOW,
    );
    expect(Object.values(wrongCatalogue).every((v) => v === false)).toBe(true);
    const wrongSurface = evidenceFlags(
      RUNNING,
      allKinds({ surface: 'portal' }),
      NOW,
    );
    expect(Object.values(wrongSurface).every((v) => v === false)).toBe(true);
  });

  it('US-80.4 an unknown running artifact identity reports false and reads no evidence', async () => {
    const prisma = prismaWith(allKinds(), oneActiveEach());
    const flags = await supplyChainPostureFlags(
      prisma,
      { artifact_digest: 'unknown', catalogue_digest: 'unknown' },
      NOW,
    );
    expect(flags.build_provenance).toBe(false);
    expect(flags.supply_chain_scans).toBe(false);
    expect(prisma.release_evidence.findMany).not.toHaveBeenCalled();
  });

  it('US-80.4 the evidence query is bound to the server-derived running artifact', async () => {
    const prisma = prismaWith([], []);
    await supplyChainPostureFlags(prisma, RUNNING, NOW);
    const arg = prisma.release_evidence.findMany.mock.calls[0][0];
    expect(arg.where).toMatchObject({
      surface: 'backend',
      artifact_digest: DIGEST,
      catalogue_digest: CATALOGUE,
    });
    expect(arg.take).toBeLessThanOrEqual(100);
  });

  it('US-80.4 key versioning needs exactly one ACTIVE version for every purpose', () => {
    expect(keyVersioningFlag(oneActiveEach())).toBe(true);
    expect(keyVersioningFlag(oneActiveEach().slice(1))).toBe(false);
    expect(
      keyVersioningFlag([
        ...oneActiveEach(),
        { purpose: KEY_PURPOSES[0], state: 'ACTIVE' },
      ]),
    ).toBe(false);
    expect(
      keyVersioningFlag([
        ...oneActiveEach(),
        { purpose: 'UNKNOWN', state: 'ACTIVE' },
      ]),
    ).toBe(false);
    expect(keyVersioningFlag(null)).toBe(false);
  });

  it('US-80.3 unreadable tables fail closed to the pure all-false default', async () => {
    const prisma = {
      release_evidence: {
        findMany: jest.fn().mockRejectedValue(new Error('relation missing')),
      },
      encryption_key_versions: {
        findMany: jest.fn().mockRejectedValue(new Error('relation missing')),
      },
    } as any;
    const view = await enforcementWithSupplyChain(prisma, RUNNING, NOW);
    expect(view).toEqual(buildEnforcement());
    expect(buildEnforcement().supply_chain).toMatchObject(
      NO_SUPPLY_CHAIN_EVIDENCE,
    );
  });

  it('US-80.4 the posture view carries no digest, key id or count', async () => {
    const prisma = prismaWith(allKinds(), oneActiveEach());
    const body = JSON.stringify(
      await enforcementWithSupplyChain(prisma, RUNNING, NOW),
    );
    expect(body).not.toContain(DIGEST);
    expect(body).not.toContain(CATALOGUE);
    expect(body).not.toMatch(/fingerprint|key_id|population_count/);
  });
});
