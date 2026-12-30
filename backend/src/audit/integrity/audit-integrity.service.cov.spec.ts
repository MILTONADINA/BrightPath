import { AuditIntegrityService } from './audit-integrity.service';
import { DomainException, ErrorCode } from '../../common/errors';
import { verifyTenantChain } from './audit-chain-verifier.helper';
import { appendAuditFact } from './audit-fact-writer.helper';
import { holdsDurableProcessAuditCapability } from '../../common/capabilities/durable-process-audit.capabilities';

jest.mock('./audit-chain-verifier.helper', () => ({
  verifyTenantChain: jest.fn(),
}));
jest.mock('./audit-fact-writer.helper', () => ({ appendAuditFact: jest.fn() }));
jest.mock(
  '../../common/capabilities/durable-process-audit.capabilities',
  () => ({
    ...jest.requireActual(
      '../../common/capabilities/durable-process-audit.capabilities',
    ),
    holdsDurableProcessAuditCapability: jest.fn(),
  }),
);

const TENANT = '11111111-1111-4111-8111-111111111111';
const holds = holdsDurableProcessAuditCapability as jest.Mock;
const verify = verifyTenantChain as jest.Mock;
const append = appendAuditFact as jest.Mock;

describe('AuditIntegrityService (coverage)', () => {
  const tx = { tx: true };
  const prisma = {
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
  };
  const svc = new AuditIntegrityService(prisma as never);
  const caller = { principalId: 'p1', operator: true, roleRows: [] };
  const q = (o: Record<string, unknown> = {}) =>
    ({
      tenant_id: TENANT,
      from_sequence: '1',
      to_sequence: '10',
      ...o,
    }) as never;

  beforeEach(() => {
    jest.clearAllMocks();
    holds.mockReturnValue(true);
    verify.mockResolvedValue({ verified: true });
    append.mockResolvedValue(undefined);
  });

  it('denies a non-operator without touching the chain', async () => {
    await expect(
      svc.verify({ ...caller, operator: false }, q()),
    ).rejects.toMatchObject({
      code: ErrorCode.AUDIT_CAPABILITY_DENIED,
    });
    expect(verify).not.toHaveBeenCalled();
  });

  it('denies an operator lacking the capability', async () => {
    holds.mockReturnValue(false);
    await expect(svc.verify(caller, q())).rejects.toBeInstanceOf(
      DomainException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects descending and oversized ranges', async () => {
    await expect(
      svc.verify(caller, q({ from_sequence: '9', to_sequence: '3' })),
    ).rejects.toMatchObject({
      code: ErrorCode.AUDIT_INTEGRITY_RANGE_INVALID,
    });
    await expect(
      svc.verify(caller, q({ from_sequence: '1', to_sequence: '50001' })),
    ).rejects.toMatchObject({
      code: ErrorCode.AUDIT_INTEGRITY_RANGE_INVALID,
    });
  });

  it('rejects a lone checkpoint half', async () => {
    await expect(
      svc.verify(caller, q({ checkpoint_sequence: '5' })),
    ).rejects.toMatchObject({
      code: ErrorCode.AUDIT_INTEGRITY_RANGE_INVALID,
    });
    await expect(
      svc.verify(caller, q({ checkpoint_hash: 'abc' })),
    ).rejects.toMatchObject({
      code: ErrorCode.AUDIT_INTEGRITY_RANGE_INVALID,
    });
  });

  it('verifies a tenant chain without checkpoint and audits the access', async () => {
    const res = await svc.verify(caller, q());
    expect(res).toEqual({ verified: true });
    expect(verify).toHaveBeenCalledWith(
      prisma,
      TENANT,
      BigInt(1),
      BigInt(10),
      undefined,
    );
    expect(append).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        tenantId: TENANT,
        principalId: 'p1',
        reasonCategory: 'chain_verified',
        targetRef: `audit_chain:${TENANT}`,
      }),
    );
  });

  it('passes a checkpoint and records divergence', async () => {
    verify.mockResolvedValue({
      verified: false,
      first_divergence: { kind: 'hash', sequence: '4' },
    });
    const res = await svc.verify(
      caller,
      q({ checkpoint_sequence: '7', checkpoint_hash: 'h' }),
    );
    expect(res.verified).toBe(false);
    expect(verify).toHaveBeenCalledWith(prisma, TENANT, BigInt(1), BigInt(10), {
      sequence: BigInt(7),
      hash: 'h',
    });
    expect(append).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ reasonCategory: 'chain_diverged' }),
    );
  });
});
