import { CustodyEvidenceReceiptService } from './custody-evidence-receipt.service';
import { ReceiptSecretRefusedError } from './evidence-receipt-filter.helper';

const DIGEST = `sha256:${'b'.repeat(64)}`;
const input = {
  runId: '11111111-2222-4333-8444-555555555555',
  claim: 'LEGACY_CREDENTIAL_INVENTORY',
  status: 'RECORDED' as const,
  evidenceIds: ['ADR-005'],
  evidenceDigest: DIGEST,
};

function prismaMock() {
  return {
    custody_evidence_receipts: {
      create: jest.fn(),
      findFirst: jest.fn(),
    },
  };
}

describe('BPA-SESSION-CUSTODY FR-001/FR-007 custody evidence receipts', () => {
  it('records an append-only receipt', async () => {
    const prisma = prismaMock();
    prisma.custody_evidence_receipts.create.mockResolvedValue({ id: 'r1' });
    const svc = new CustodyEvidenceReceiptService(prisma as never);
    await expect(svc.record(input)).resolves.toEqual({ id: 'r1' });
    expect(prisma.custody_evidence_receipts.create).toHaveBeenCalledWith({
      data: {
        run_id: input.runId,
        claim: input.claim,
        status: 'RECORDED',
        evidence_ids: ['ADR-005'],
        evidence_digest: DIGEST,
      },
    });
  });

  it('a replayed run converges on the first row (unique conflict reads it)', async () => {
    const prisma = prismaMock();
    prisma.custody_evidence_receipts.create.mockRejectedValue({
      code: 'P2002',
    });
    prisma.custody_evidence_receipts.findFirst.mockResolvedValue({
      id: 'first',
    });
    const svc = new CustodyEvidenceReceiptService(prisma as never);
    await expect(svc.record(input)).resolves.toEqual({ id: 'first' });
  });

  it('other errors, or a conflict with no readable row, propagate', async () => {
    const prisma = prismaMock();
    prisma.custody_evidence_receipts.create.mockRejectedValueOnce(
      new Error('down'),
    );
    const svc = new CustodyEvidenceReceiptService(prisma as never);
    await expect(svc.record(input)).rejects.toThrow('down');
    prisma.custody_evidence_receipts.create.mockRejectedValueOnce({
      code: 'P2002',
    });
    prisma.custody_evidence_receipts.findFirst.mockResolvedValueOnce(null);
    await expect(svc.record(input)).rejects.toEqual({ code: 'P2002' });
  });

  it('refuses a secret-shaped field before any write', async () => {
    const prisma = prismaMock();
    const svc = new CustodyEvidenceReceiptService(prisma as never);
    await expect(
      svc.record({ ...input, evidenceIds: ['$2b$10$N9qo8uLOickgx2ZMRZoMye'] }),
    ).rejects.toBeInstanceOf(ReceiptSecretRefusedError);
    expect(prisma.custody_evidence_receipts.create).not.toHaveBeenCalled();
  });

  it('latest reads one newest row per claim', async () => {
    const prisma = prismaMock();
    prisma.custody_evidence_receipts.findFirst.mockResolvedValue(null);
    await new CustodyEvidenceReceiptService(prisma as never).latest('X');
    expect(prisma.custody_evidence_receipts.findFirst).toHaveBeenCalledWith({
      where: { claim: 'X' },
      orderBy: { created_at: 'desc' },
    });
  });
});
