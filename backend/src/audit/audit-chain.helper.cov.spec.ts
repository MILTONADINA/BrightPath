import {
  sealPendingAuditFacts,
  writeAuditCheckpoint,
} from './audit-chain.helper';
import type {
  AuditCheckpointMirror,
  AuditCheckpointSigner,
} from './audit-checkpoint.port';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCOPE_LIKE = expect.stringContaining('');

describe('sealPendingAuditFacts fails closed on a missing chain head', () => {
  it('throws when the locked head row cannot be read exactly once', async () => {
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      $queryRaw: jest.fn().mockResolvedValue([]),
      audit_logs: { findMany: jest.fn(), updateMany: jest.fn() },
    };
    const prisma = { $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) };
    await expect(
      sealPendingAuditFacts(prisma as never, TENANT),
    ).rejects.toThrow('audit chain head missing');
    expect(tx.audit_logs.findMany).not.toHaveBeenCalled();
    expect(tx.audit_logs.updateMany).not.toHaveBeenCalled();
  });
});

describe('writeAuditCheckpoint', () => {
  const signer = (
    over: Partial<AuditCheckpointSigner> = {},
  ): AuditCheckpointSigner => ({
    keyRef: 'key-1',
    sign: jest.fn().mockReturnValue('sig'),
    verify: jest.fn(),
    ...over,
  });
  const mirror = (): AuditCheckpointMirror => ({
    put: jest.fn().mockResolvedValue('mirror://1'),
    get: jest.fn(),
  });
  const row = {
    id: 'cp1',
    chain_scope: 'scope',
    through_sequence: BigInt(7),
    head_hash: 'hh',
    created_at: new Date('2026-06-01T00:00:00Z'),
    signature: 'sig',
  };
  const prismaWith = (
    over: Record<string, unknown> = {},
    head: unknown = { last_sequence: BigInt(7), last_hash: 'hh' },
  ) => ({
    audit_chain_heads: { findFirst: jest.fn().mockResolvedValue(head) },
    audit_chain_checkpoints: {
      create: jest.fn().mockResolvedValue(row),
      findFirst: jest.fn(),
      ...over,
    },
  });

  it('returns null without signing when the chain is empty or no key is provisioned', async () => {
    const m = mirror();
    const s = signer();
    expect(
      await writeAuditCheckpoint(prismaWith({}, null) as never, s, m, TENANT),
    ).toBeNull();
    expect(
      await writeAuditCheckpoint(
        prismaWith() as never,
        signer({ keyRef: null }),
        m,
        TENANT,
      ),
    ).toBeNull();
    expect(s.sign).not.toHaveBeenCalled();
    expect(m.put).not.toHaveBeenCalled();
  });

  it('mirrors before the local row and returns the stored checkpoint', async () => {
    const m = mirror();
    const prisma = prismaWith();
    const ref = await writeAuditCheckpoint(
      prisma as never,
      signer(),
      m,
      TENANT,
    );
    expect(ref).toMatchObject({
      id: 'cp1',
      through_sequence: 7,
      signature: 'sig',
    });
    expect(m.put).toHaveBeenCalledWith(
      SCOPE_LIKE,
      7,
      expect.stringContaining('"key_ref":"key-1"'),
    );
    expect(
      prisma.audit_chain_checkpoints.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      through_sequence: BigInt(7),
      mirror_ref: 'mirror://1',
      key_ref: 'key-1',
    });
  });

  it('reuses the concurrent writer checkpoint on a unique-violation (P2002)', async () => {
    const dup = Object.assign(new Error('dup'), { code: 'P2002' });
    const prisma = prismaWith({
      create: jest.fn().mockRejectedValue(dup),
      findFirst: jest.fn().mockResolvedValue(row),
    });
    await expect(
      writeAuditCheckpoint(prisma as never, signer(), mirror(), TENANT),
    ).resolves.toMatchObject({ id: 'cp1' });
    expect(prisma.audit_chain_checkpoints.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: TENANT,
        through_sequence: BigInt(7),
      }),
    });
  });

  it('rethrows a P2002 whose twin vanished and any other write error', async () => {
    const dup = Object.assign(new Error('dup'), { code: 'P2002' });
    const gone = prismaWith({
      create: jest.fn().mockRejectedValue(dup),
      findFirst: jest.fn().mockResolvedValue(null),
    });
    await expect(
      writeAuditCheckpoint(gone as never, signer(), mirror(), TENANT),
    ).rejects.toBe(dup);
    const boom = new Error('db down');
    const other = prismaWith({ create: jest.fn().mockRejectedValue(boom) });
    await expect(
      writeAuditCheckpoint(other as never, signer(), mirror(), TENANT),
    ).rejects.toBe(boom);
    expect(other.audit_chain_checkpoints.findFirst).not.toHaveBeenCalled();
  });
});
