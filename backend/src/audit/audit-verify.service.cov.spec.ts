import { ErrorCode } from '../common/errors/error-codes';
import {
  AUDIT_GENESIS_HASH,
  auditChainScope,
  auditManifestIntact,
} from '../common/graph-security-audit-policy-helper';
import {
  AUDIT_VERIFY_MAX_RANGE,
  AuditVerifyService,
} from './audit-verify.service';
import {
  latestAuditCheckpoint,
  readChainHead,
  sealPendingAuditFacts,
  writeAuditCheckpoint,
} from './audit-chain.helper';
import { verifyAuditCohort } from './audit-export-stream.helper';

jest.mock('../common/graph-security-audit-policy-helper', () => ({
  ...jest.requireActual('../common/graph-security-audit-policy-helper'),
  auditManifestIntact: jest.fn(),
}));
jest.mock('./audit-chain.helper', () => ({
  latestAuditCheckpoint: jest.fn(),
  readChainHead: jest.fn(),
  sealPendingAuditFacts: jest.fn(),
  writeAuditCheckpoint: jest.fn(),
}));
jest.mock('./audit-export-stream.helper', () => ({
  verifyAuditCohort: jest.fn(),
}));

const T = 'tenant-1';
const cp = (o: object = {}) => ({
  id: 'cp-1',
  chain_scope: auditChainScope(T),
  through_sequence: 5,
  head_hash: 'h',
  signature: 's',
  ...o,
});
const held = (o: object = {}) =>
  JSON.stringify({
    through_sequence: 5,
    head_hash: 'h',
    signature: 's',
    chain_scope: auditChainScope(T),
    ...o,
  });
const OK = { status: 'VERIFIED', fact_count: 3, head_hash: 'h' };

function build() {
  const signer = { verify: jest.fn().mockReturnValue(true) };
  const mirror = { get: jest.fn() };
  const alerts = { recordRun: jest.fn(), recordBreak: jest.fn() };
  const prisma: any = { audit_verification_runs: { findFirst: jest.fn() } };
  return {
    signer,
    mirror,
    alerts,
    prisma,
    svc: new AuditVerifyService(
      prisma,
      signer as never,
      mirror as never,
      alerts as never,
    ),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  (latestAuditCheckpoint as jest.Mock).mockResolvedValue(null);
  (readChainHead as jest.Mock).mockResolvedValue({
    lastSequence: 10,
    lastHash: 'head',
  });
  (verifyAuditCohort as jest.Mock).mockResolvedValue(OK);
  (auditManifestIntact as jest.Mock).mockReturnValue(true);
  (writeAuditCheckpoint as jest.Mock).mockResolvedValue(undefined);
});

describe('verifyLiveRange', () => {
  it('verifies the bounded range against the live cohort and records the run', async () => {
    const { svc, alerts, prisma } = build();
    await expect(svc.verifyLiveRange(T, 1, 10)).resolves.toBe(OK);
    const [, pseudo, scope, inRange, , mode] = (verifyAuditCohort as jest.Mock)
      .mock.calls[0];
    expect(pseudo).toMatchObject({
      first_sequence: 1,
      last_sequence: 10,
      first_prev_hash: AUDIT_GENESIS_HASH,
      head_hash: 'head',
      fact_count: 10,
    });
    expect(scope).toMatchObject({
      tenantId: T,
      schoolScoped: false,
      schoolId: null,
    });
    expect(inRange).toBeNull();
    expect(mode).toBe('LIVE');
    expect(verifyAuditCohort).toHaveBeenCalledWith(
      prisma,
      expect.anything(),
      expect.anything(),
      null,
      expect.any(Function),
      'LIVE',
    );
    expect(alerts.recordRun).toHaveBeenCalledWith(
      T,
      'ON_DEMAND',
      { from: 1, through: 10 },
      OK,
    );
  });

  it('does not claim the head hash or genesis for a partial mid-chain range', async () => {
    const { svc } = build();
    await svc.verifyLiveRange(T, 3, 6, 'SCHEDULED');
    const pseudo = (verifyAuditCohort as jest.Mock).mock.calls[0][1];
    expect(pseudo).toMatchObject({
      first_sequence: 3,
      last_sequence: 6,
      first_prev_hash: null,
      head_hash: null,
    });
  });

  it('caps the range at the maximum verifier window', async () => {
    (readChainHead as jest.Mock).mockResolvedValue({
      lastSequence: 500_000,
      lastHash: 'h',
    });
    const { svc } = build();
    await svc.verifyLiveRange(T, 1, 500_000);
    expect(
      (verifyAuditCohort as jest.Mock).mock.calls[0][1].last_sequence,
    ).toBe(AUDIT_VERIFY_MAX_RANGE);
  });

  it('is vacuously verified when the range is empty', async () => {
    const { svc } = build();
    await expect(svc.verifyLiveRange(T, 20, 30)).resolves.toEqual({
      status: 'VERIFIED',
      fact_count: 0,
      head_hash: 'head',
    });
    expect(verifyAuditCohort).not.toHaveBeenCalled();
  });

  it('reports CHECKPOINT_INVALID when the mirror lacks or disagrees with the local checkpoint', async () => {
    const { svc, mirror, alerts } = build();
    (latestAuditCheckpoint as jest.Mock).mockResolvedValue(cp());
    mirror.get.mockResolvedValueOnce(null);
    await expect(svc.verifyLiveRange(T, 1, 10)).resolves.toMatchObject({
      status: 'BROKEN',
      break_class: 'CHECKPOINT_INVALID',
    });
    expect(mirror.get).toHaveBeenCalledWith(auditChainScope(T), 5);
    mirror.get.mockResolvedValueOnce(held({ head_hash: 'different' }));
    await expect(svc.verifyLiveRange(T, 1, 10)).resolves.toMatchObject({
      break_class: 'CHECKPOINT_INVALID',
    });
    mirror.get.mockResolvedValueOnce(held({ signature: 'forged' }));
    await expect(svc.verifyLiveRange(T, 1, 10)).resolves.toMatchObject({
      break_class: 'CHECKPOINT_INVALID',
    });
    expect(alerts.recordRun).toHaveBeenCalledTimes(3);
    expect(verifyAuditCohort).not.toHaveBeenCalled();
  });

  it('detects rollback when the store is behind the independently held checkpoint', async () => {
    const { svc, mirror } = build();
    (latestAuditCheckpoint as jest.Mock).mockResolvedValue(
      cp({ through_sequence: 50 }),
    );
    mirror.get.mockResolvedValue(held({ through_sequence: 50 }));
    await expect(svc.verifyLiveRange(T, 1, 100)).resolves.toMatchObject({
      status: 'BROKEN',
      break_class: 'ROLLBACK',
      sequence: 11,
    });
  });

  it('passes an in-range checkpoint to the cohort verifier, and the signature verifier delegates to the signer', async () => {
    const { svc, mirror, signer } = build();
    (latestAuditCheckpoint as jest.Mock).mockResolvedValue(cp());
    mirror.get.mockResolvedValue(held());
    await svc.verifyLiveRange(T, 1, 10);
    const [, , , inRange, verifySig] = (verifyAuditCohort as jest.Mock).mock
      .calls[0];
    expect(inRange).toMatchObject({ id: 'cp-1', through_sequence: 5 });
    expect(verifySig('p', 'sig')).toBe(true);
    expect(signer.verify).toHaveBeenCalledWith('p', 'sig');
  });

  it('ignores a checkpoint outside the verified range', async () => {
    const { svc, mirror } = build();
    (latestAuditCheckpoint as jest.Mock).mockResolvedValue(
      cp({ through_sequence: 2 }),
    );
    mirror.get.mockResolvedValue(held({ through_sequence: 2 }));
    await svc.verifyLiveRange(T, 4, 10);
    expect((verifyAuditCohort as jest.Mock).mock.calls[0][3]).toBeNull();
  });
});

describe('verifyManifest', () => {
  const manifest: any = {
    tenant_id: T,
    chain_scope: auditChainScope(T),
    window_start: '2026-01-01T00:00:00Z',
    window_end: '2026-02-01T00:00:00Z',
  };

  it('hides a manifest of another tenant or chain scope as not found', async () => {
    const { svc } = build();
    await expect(
      svc.verifyManifest(T, { ...manifest, tenant_id: 'other' }),
    ).rejects.toMatchObject({ code: ErrorCode.AUDIT_EXPORT_NOT_FOUND });
    await expect(
      svc.verifyManifest(T, { ...manifest, chain_scope: 'tenant:other' }),
    ).rejects.toMatchObject({ code: ErrorCode.AUDIT_EXPORT_NOT_FOUND });
    expect(verifyAuditCohort).not.toHaveBeenCalled();
  });

  it('records and returns a manifest-mismatch break when the manifest was altered', async () => {
    (auditManifestIntact as jest.Mock).mockReturnValue(false);
    const { svc, alerts } = build();
    const out = await svc.verifyManifest(T, manifest);
    expect(out).toMatchObject({
      status: 'BROKEN',
      break_class: 'MANIFEST_MISMATCH',
    });
    expect(alerts.recordBreak).toHaveBeenCalledWith(
      T,
      'ON_DEMAND',
      out,
      manifest,
    );
    expect(verifyAuditCohort).not.toHaveBeenCalled();
  });

  it('returns the first break found in the live cohort without consulting the checkpoint', async () => {
    const broken = {
      status: 'BROKEN',
      break_class: 'HASH_MISMATCH',
      sequence: 4,
      index: 1,
    };
    (verifyAuditCohort as jest.Mock).mockResolvedValue(broken);
    const { svc, alerts } = build();
    await expect(svc.verifyManifest(T, manifest)).resolves.toBe(broken);
    expect(alerts.recordBreak).toHaveBeenCalledWith(
      T,
      'ON_DEMAND',
      broken,
      manifest,
    );
    expect(readChainHead).not.toHaveBeenCalled();
    const scope = (verifyAuditCohort as jest.Mock).mock.calls[0][2];
    expect(scope.windowStart).toEqual(new Date(manifest.window_start));
    expect(scope.windowEnd).toEqual(new Date(manifest.window_end));
  });

  it('accepts a verified cohort with no checkpoint', async () => {
    const { svc } = build();
    await expect(svc.verifyManifest(T, manifest)).resolves.toBe(OK);
  });

  it('breaks on a mirror mismatch or rollback even if the cohort verifies', async () => {
    const { svc, mirror } = build();
    (latestAuditCheckpoint as jest.Mock).mockResolvedValue(cp());
    mirror.get.mockResolvedValueOnce(null);
    await expect(svc.verifyManifest(T, manifest)).resolves.toMatchObject({
      break_class: 'CHECKPOINT_INVALID',
    });
    (latestAuditCheckpoint as jest.Mock).mockResolvedValue(
      cp({ through_sequence: 99 }),
    );
    mirror.get.mockResolvedValueOnce(held({ through_sequence: 99 }));
    await expect(svc.verifyManifest(T, manifest)).resolves.toMatchObject({
      break_class: 'ROLLBACK',
      sequence: 11,
    });
    (latestAuditCheckpoint as jest.Mock).mockResolvedValue(cp());
    mirror.get.mockResolvedValueOnce(held());
    await expect(svc.verifyManifest(T, manifest)).resolves.toBe(OK);
  });
});

describe('runScheduledPass', () => {
  it('seals, checkpoints and starts at the beginning when no prior run exists', async () => {
    const { svc, prisma, alerts, signer, mirror } = build();
    prisma.audit_verification_runs.findFirst.mockResolvedValue(null);
    await svc.runScheduledPass(T);
    expect(sealPendingAuditFacts).toHaveBeenCalledWith(prisma, T);
    expect(writeAuditCheckpoint).toHaveBeenCalledWith(
      prisma,
      signer,
      mirror,
      T,
    );
    expect(prisma.audit_verification_runs.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          chain_scope: auditChainScope(T),
          tenant_id: T,
          mode: 'SCHEDULED',
        },
      }),
    );
    expect(alerts.recordRun).toHaveBeenCalledWith(
      T,
      'SCHEDULED',
      { from: 1, through: 10 },
      OK,
    );
  });

  it('continues after the last verified sequence and wraps past the head', async () => {
    const { svc, prisma, alerts } = build();
    prisma.audit_verification_runs.findFirst.mockResolvedValue({
      through_sequence: BigInt(4),
    });
    await svc.runScheduledPass(T);
    expect(alerts.recordRun).toHaveBeenLastCalledWith(
      T,
      'SCHEDULED',
      { from: 5, through: 10 },
      OK,
    );
    prisma.audit_verification_runs.findFirst.mockResolvedValue({
      through_sequence: 10,
    });
    await svc.runScheduledPass(T);
    expect(alerts.recordRun).toHaveBeenLastCalledWith(
      T,
      'SCHEDULED',
      { from: 1, through: 10 },
      OK,
    );
  });

  it('survives a checkpoint custody failure', async () => {
    (writeAuditCheckpoint as jest.Mock).mockRejectedValue(
      new Error('no custody'),
    );
    const { svc, prisma } = build();
    prisma.audit_verification_runs.findFirst.mockResolvedValue(null);
    await expect(svc.runScheduledPass(T)).resolves.toBe(OK);
  });
});
