import {
  AUDIT_GENESIS_HASH,
  AUDIT_PLATFORM_CHAIN_SCOPE,
  verifyAuditChain,
} from '../common/graph-security-audit-policy-helper';
import {
  AUDIT_PLATFORM_VERIFY_MAX_RANGE,
  sealPendingPlatformAuditFacts,
  verifyPlatformLiveRange,
  writePlatformAuditCheckpoint,
} from './audit-platform-chain.helper';

jest.mock('../common/graph-security-audit-policy-helper', () => ({
  ...jest.requireActual('../common/graph-security-audit-policy-helper'),
  verifyAuditChain: jest.fn(),
  redactAuditFactForExport: jest.fn((f: unknown) => f),
}));

const P = AUDIT_PLATFORM_CHAIN_SCOPE;
const ckRow = (o: object = {}) => ({
  id: 'cp-1',
  chain_scope: P,
  tenant_id: null,
  through_sequence: BigInt(3),
  head_hash: 'h3',
  signature: 'sig',
  key_ref: 'k',
  mirror_ref: 'm',
  created_at: new Date('2026-01-01T00:00:00Z'),
  ...o,
});

function build() {
  const prisma: any = {
    audit_chain_heads: { findFirst: jest.fn(), updateMany: jest.fn() },
    audit_chain_checkpoints: { findFirst: jest.fn(), create: jest.fn() },
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
  };
  prisma.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(prisma));
  const signer = {
    keyRef: 'key-1',
    sign: jest.fn().mockReturnValue('sig'),
    verify: jest.fn().mockReturnValue(true),
  };
  const mirror = {
    put: jest.fn().mockResolvedValue('mirror-ref'),
    get: jest.fn(),
  };
  return { prisma, signer, mirror };
}
const head = (p: any, seq: number, hash = 'hh') =>
  p.audit_chain_heads.findFirst.mockResolvedValue({
    last_sequence: BigInt(seq),
    last_hash: hash,
  });

describe('sealPendingPlatformAuditFacts head lock', () => {
  it('fails closed when the platform chain head row is missing', async () => {
    const { prisma } = build();
    prisma.$queryRaw
      .mockResolvedValueOnce([{ id: 'x' }])
      .mockResolvedValueOnce([]);
    await expect(sealPendingPlatformAuditFacts(prisma)).rejects.toThrow(
      'audit platform chain head missing',
    );
    expect(prisma.audit_chain_heads.updateMany).not.toHaveBeenCalled();
  });

  it('seals nothing when no unsealed authoritative fact exists', async () => {
    const { prisma } = build();
    prisma.$queryRaw.mockResolvedValueOnce([]);
    await expect(sealPendingPlatformAuditFacts(prisma)).resolves.toBe(0);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });
});

describe('writePlatformAuditCheckpoint', () => {
  it('writes nothing for an empty chain or a signer without a key', async () => {
    const { prisma, signer, mirror } = build();
    head(prisma, 0);
    expect(
      await writePlatformAuditCheckpoint(
        prisma,
        signer as never,
        mirror as never,
      ),
    ).toBeNull();
    head(prisma, 4);
    expect(
      await writePlatformAuditCheckpoint(
        prisma,
        { ...signer, keyRef: '' } as never,
        mirror as never,
      ),
    ).toBeNull();
    prisma.audit_chain_heads.findFirst.mockResolvedValue(null);
    expect(
      await writePlatformAuditCheckpoint(
        prisma,
        signer as never,
        mirror as never,
      ),
    ).toBeNull();
    expect(mirror.put).not.toHaveBeenCalled();
  });

  it('mirrors the signed head before persisting the local row', async () => {
    const { prisma, signer, mirror } = build();
    head(prisma, 3, 'h3');
    const order: string[] = [];
    mirror.put.mockImplementation(
      async () => (order.push('mirror'), 'mirror-ref'),
    );
    prisma.audit_chain_checkpoints.create.mockImplementation(
      async () => (order.push('db'), ckRow()),
    );
    const out = await writePlatformAuditCheckpoint(
      prisma,
      signer as never,
      mirror as never,
    );
    expect(order).toEqual(['mirror', 'db']);
    expect(mirror.put).toHaveBeenCalledWith(
      P,
      3,
      expect.stringContaining('"signature":"sig"'),
    );
    expect(
      prisma.audit_chain_checkpoints.create.mock.calls[0][0].data,
    ).toMatchObject({
      chain_scope: P,
      tenant_id: null,
      through_sequence: BigInt(3),
      head_hash: 'h3',
      key_ref: 'key-1',
      mirror_ref: 'mirror-ref',
    });
    expect(out).toMatchObject({ through_sequence: 3, head_hash: 'h3' });
  });

  it('returns the existing row on a duplicate checkpoint, rethrows otherwise', async () => {
    const { prisma, signer, mirror } = build();
    head(prisma, 3);
    const dup = Object.assign(new Error('dup'), { code: 'P2002' });
    prisma.audit_chain_checkpoints.create.mockRejectedValue(dup);
    prisma.audit_chain_checkpoints.findFirst.mockResolvedValueOnce(ckRow());
    expect(
      await writePlatformAuditCheckpoint(
        prisma,
        signer as never,
        mirror as never,
      ),
    ).toMatchObject({ id: 'cp-1' });
    expect(prisma.audit_chain_checkpoints.findFirst).toHaveBeenCalledWith({
      where: { chain_scope: P, tenant_id: null, through_sequence: BigInt(3) },
    });
    prisma.audit_chain_checkpoints.findFirst.mockResolvedValueOnce(null);
    await expect(
      writePlatformAuditCheckpoint(prisma, signer as never, mirror as never),
    ).rejects.toBe(dup);
    const other = new Error('db');
    prisma.audit_chain_checkpoints.create.mockRejectedValue(other);
    await expect(
      writePlatformAuditCheckpoint(prisma, signer as never, mirror as never),
    ).rejects.toBe(other);
  });
});

describe('verifyPlatformLiveRange', () => {
  const heldFor = (o: object = {}) =>
    JSON.stringify({
      chain_scope: P,
      through_sequence: 3,
      head_hash: 'h3',
      signature: 'sig',
      ...o,
    });
  const fact = (sequence: number, event_hash: string) => ({
    sequence,
    event_hash,
    prev_hash: 'p',
  });

  beforeEach(() => (verifyAuditChain as jest.Mock).mockReset());

  it('is vacuously verified for an empty range without a checkpoint', async () => {
    const { prisma, signer, mirror } = build();
    head(prisma, 2, 'h2');
    prisma.audit_chain_checkpoints.findFirst.mockResolvedValue(null);
    await expect(
      verifyPlatformLiveRange(prisma, signer as never, mirror as never, 5, 9),
    ).resolves.toEqual({
      result: { status: 'VERIFIED', fact_count: 0, head_hash: 'h2' },
      range: { from: 5, through: 2 },
    });
  });

  it('breaks on a missing, different or badly signed mirrored checkpoint', async () => {
    const { prisma, signer, mirror } = build();
    head(prisma, 10);
    prisma.audit_chain_checkpoints.findFirst.mockResolvedValue(ckRow());
    mirror.get.mockResolvedValueOnce(null);
    expect(
      (
        await verifyPlatformLiveRange(
          prisma,
          signer as never,
          mirror as never,
          1,
          10,
        )
      ).result,
    ).toMatchObject({ break_class: 'CHECKPOINT_INVALID' });
    expect(mirror.get).toHaveBeenCalledWith(P, 3);
    mirror.get.mockResolvedValueOnce(heldFor({ head_hash: 'x' }));
    expect(
      (
        await verifyPlatformLiveRange(
          prisma,
          signer as never,
          mirror as never,
          1,
          10,
        )
      ).result,
    ).toMatchObject({ break_class: 'CHECKPOINT_INVALID' });
    mirror.get.mockResolvedValueOnce(heldFor({ signature: 'x' }));
    expect(
      (
        await verifyPlatformLiveRange(
          prisma,
          signer as never,
          mirror as never,
          1,
          10,
        )
      ).result,
    ).toMatchObject({ break_class: 'CHECKPOINT_INVALID' });
    signer.verify.mockReturnValueOnce(false);
    mirror.get.mockResolvedValueOnce(heldFor());
    expect(
      (
        await verifyPlatformLiveRange(
          prisma,
          signer as never,
          mirror as never,
          1,
          10,
        )
      ).result,
    ).toMatchObject({ break_class: 'CHECKPOINT_INVALID' });
  });

  it('detects rollback when the chain is shorter than the held checkpoint', async () => {
    const { prisma, signer, mirror } = build();
    head(prisma, 2);
    prisma.audit_chain_checkpoints.findFirst.mockResolvedValue(ckRow());
    mirror.get.mockResolvedValue(heldFor());
    const { result } = await verifyPlatformLiveRange(
      prisma,
      signer as never,
      mirror as never,
      1,
      10,
    );
    expect(result).toMatchObject({
      status: 'BROKEN',
      break_class: 'ROLLBACK',
      sequence: 3,
    });
  });

  it('verifies a page from genesis and the running head against the store head', async () => {
    const { prisma, signer, mirror } = build();
    head(prisma, 2, 'h2');
    prisma.audit_chain_checkpoints.findFirst.mockResolvedValue(null);
    prisma.$queryRaw.mockResolvedValue([fact(1, 'h1'), fact(2, 'h2')]);
    (verifyAuditChain as jest.Mock).mockReturnValue({
      status: 'VERIFIED',
      head_hash: 'h2',
      fact_count: 2,
    });
    const out = await verifyPlatformLiveRange(
      prisma,
      signer as never,
      mirror as never,
      1,
      2,
    );
    expect(out).toEqual({
      result: { status: 'VERIFIED', fact_count: 2, head_hash: 'h2' },
      range: { from: 1, through: 2 },
    });
    expect((verifyAuditChain as jest.Mock).mock.calls[0][1]).toMatchObject({
      chainScope: P,
      mode: 'LIVE',
      expectedFirstSequence: 1,
      expectedFirstPrevHash: AUDIT_GENESIS_HASH,
    });
  });

  it('passes no expected prev hash mid-chain and caps the span', async () => {
    const { prisma, signer, mirror } = build();
    head(prisma, 500_000);
    prisma.audit_chain_checkpoints.findFirst.mockResolvedValue(null);
    prisma.$queryRaw.mockResolvedValue([]);
    const out = await verifyPlatformLiveRange(
      prisma,
      signer as never,
      mirror as never,
      5,
      500_000,
    );
    expect(out.range).toEqual({
      from: 5,
      through: 5 + AUDIT_PLATFORM_VERIFY_MAX_RANGE - 1,
    });
    expect(out.result).toMatchObject({
      status: 'BROKEN',
      break_class: 'DELETION',
      sequence: 5,
    });
  });

  it('returns the verifier break unchanged', async () => {
    const { prisma, signer, mirror } = build();
    head(prisma, 2);
    prisma.audit_chain_checkpoints.findFirst.mockResolvedValue(null);
    prisma.$queryRaw.mockResolvedValue([fact(1, 'h1')]);
    const broken = {
      status: 'BROKEN',
      break_class: 'HASH_MISMATCH',
      sequence: 1,
      index: 0,
    };
    (verifyAuditChain as jest.Mock).mockReturnValue(broken);
    expect(
      (
        await verifyPlatformLiveRange(
          prisma,
          signer as never,
          mirror as never,
          1,
          2,
        )
      ).result,
    ).toBe(broken);
  });

  it('flags a mutation when the fact at the checkpoint differs from the held head', async () => {
    const { prisma, signer, mirror } = build();
    head(prisma, 3, 'h3');
    prisma.audit_chain_checkpoints.findFirst.mockResolvedValue(ckRow());
    mirror.get.mockResolvedValue(heldFor());
    prisma.$queryRaw.mockResolvedValue([
      fact(1, 'a'),
      fact(2, 'b'),
      fact(3, 'TAMPERED'),
    ]);
    (verifyAuditChain as jest.Mock).mockReturnValue({
      status: 'VERIFIED',
      head_hash: 'TAMPERED',
    });
    expect(
      (
        await verifyPlatformLiveRange(
          prisma,
          signer as never,
          mirror as never,
          1,
          3,
        )
      ).result,
    ).toMatchObject({
      break_class: 'MUTATION',
      sequence: 3,
    });
  });

  it('accepts a matching checkpoint fact and a running head equal to the store head', async () => {
    const { prisma, signer, mirror } = build();
    head(prisma, 3, 'h3');
    prisma.audit_chain_checkpoints.findFirst.mockResolvedValue(ckRow());
    mirror.get.mockResolvedValue(heldFor());
    prisma.$queryRaw.mockResolvedValue([
      fact(1, 'a'),
      fact(2, 'b'),
      fact(3, 'h3'),
    ]);
    (verifyAuditChain as jest.Mock).mockReturnValue({
      status: 'VERIFIED',
      head_hash: 'h3',
    });
    expect(
      (
        await verifyPlatformLiveRange(
          prisma,
          signer as never,
          mirror as never,
          1,
          3,
        )
      ).result,
    ).toEqual({
      status: 'VERIFIED',
      fact_count: 3,
      head_hash: 'h3',
    });
  });

  it('flags a manifest mismatch when the running head is not the store head', async () => {
    const { prisma, signer, mirror } = build();
    head(prisma, 2, 'store-head');
    prisma.audit_chain_checkpoints.findFirst.mockResolvedValue(null);
    prisma.$queryRaw.mockResolvedValue([fact(1, 'a'), fact(2, 'b')]);
    (verifyAuditChain as jest.Mock).mockReturnValue({
      status: 'VERIFIED',
      head_hash: 'different',
    });
    expect(
      (
        await verifyPlatformLiveRange(
          prisma,
          signer as never,
          mirror as never,
          1,
          2,
        )
      ).result,
    ).toMatchObject({
      break_class: 'MANIFEST_MISMATCH',
      sequence: 2,
    });
  });

  it('flags deletion when a page ends before the requested range', async () => {
    const { prisma, signer, mirror } = build();
    head(prisma, 4, 'h4');
    prisma.audit_chain_checkpoints.findFirst.mockResolvedValue(null);
    prisma.$queryRaw
      .mockResolvedValueOnce([fact(1, 'a'), fact(2, 'b')])
      .mockResolvedValueOnce([]);
    (verifyAuditChain as jest.Mock).mockReturnValue({
      status: 'VERIFIED',
      head_hash: 'b',
    });
    expect(
      (
        await verifyPlatformLiveRange(
          prisma,
          signer as never,
          mirror as never,
          1,
          4,
        )
      ).result,
    ).toMatchObject({
      break_class: 'DELETION',
      sequence: 3,
    });
  });
});
