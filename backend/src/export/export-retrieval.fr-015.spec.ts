import { NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { FinancePayerPaymentsService } from '../finance/finance-payer-payments.service';
import { ExportRetrievalService } from './export-retrieval.service';

/**
 * FR-015 recipient binding (BP-EXPORT-RETRIEVE-001): a revoked or substituted
 * recipient is denied before bytes, a sibling-school export answers the same
 * not-found as an absent one (no count or existence leak), and a sibling-school
 * payer lookup by a staff finance role is not found.
 */

const USER = '00000000-0000-4000-8000-0000000000a1';
const OTHER = '00000000-0000-4000-8000-0000000000a9';
const TENANT = '00000000-0000-4000-8000-0000000000b1';
const ORG_A = '00000000-0000-4000-8000-0000000000c1';
const ORG_B = '00000000-0000-4000-8000-0000000000c2';
const JOB = '00000000-0000-4000-8000-0000000000e1';
const RECIPIENT = '00000000-0000-4000-8000-0000000000f1';
const SUBSTITUTE = '00000000-0000-4000-8000-0000000000f2';
const NOW = new Date('2026-11-10T15:00:00Z');
const LATER = new Date('2026-11-11T15:00:00Z');

const readyJob = () => ({
  id: JOB,
  tenant_id: TENANT,
  organization_id: ORG_A,
  requester_id: USER,
  purpose: 'ADMINISTRATIVE_REPORT',
  state: 'READY',
  artifact_digest: 'digest-1',
  expires_at: LATER,
});

describe('FR-015 export retrieval recipient binding', () => {
  const tx = {
    export_jobs: { findFirst: jest.fn(), updateMany: jest.fn() },
    export_recipients: { findMany: jest.fn() },
    export_retrievals: { create: jest.fn() },
    export_disclosure_receipts: { create: jest.fn() },
  };
  const prisma = {
    user_roles: { findMany: jest.fn() },
    export_jobs: tx.export_jobs,
    $transaction: jest.fn(),
  };
  let service: ExportRetrievalService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: ORG_A },
    ]);
    tx.export_jobs.findFirst.mockResolvedValue(readyJob());
    tx.export_retrievals.create.mockResolvedValue({ id: 'retrieval-1' });
    tx.export_disclosure_receipts.create.mockResolvedValue({ id: 'receipt-1' });
    prisma.$transaction.mockImplementation(
      (work: (client: typeof tx) => unknown) => work(tx),
    );
    service = new ExportRetrievalService(prisma as never);
  });

  it('FR-015 a revoked recipient is denied before any grant, row or receipt', async () => {
    tx.export_recipients.findMany.mockResolvedValue([
      {
        recipient_id: RECIPIENT,
        confirmed_at: NOW,
        revoked_at: NOW,
      },
    ]);

    await expect(
      service.requestRetrieval(USER, TENANT, JOB, RECIPIENT, NOW),
    ).rejects.toMatchObject({ code: ErrorCode.EXPORT_RECIPIENT_MISMATCH });
    expect(tx.export_retrievals.create).not.toHaveBeenCalled();
    expect(tx.export_disclosure_receipts.create).not.toHaveBeenCalled();
  });

  it('FR-015 a substituted recipient that is not bound to the export is denied before bytes', async () => {
    tx.export_recipients.findMany.mockResolvedValue([
      { recipient_id: OTHER, confirmed_at: NOW, revoked_at: null },
    ]);

    await expect(
      service.requestRetrieval(USER, TENANT, JOB, SUBSTITUTE, NOW),
    ).rejects.toMatchObject({ code: ErrorCode.EXPORT_RECIPIENT_MISMATCH });
    expect(tx.export_retrievals.create).not.toHaveBeenCalled();
    expect(tx.export_disclosure_receipts.create).not.toHaveBeenCalled();
  });

  it('FR-015 a sibling-school export is answered exactly like an absent export', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: ORG_B },
    ]);
    tx.export_jobs.findFirst.mockResolvedValueOnce(null);
    const siblingError = await service
      .requestRetrieval(USER, TENANT, JOB, RECIPIENT, NOW)
      .catch((error: unknown) => error);

    tx.export_jobs.findFirst.mockResolvedValueOnce(null);
    const absentError = await service
      .requestRetrieval(
        USER,
        TENANT,
        '00000000-0000-4000-8000-0000000000e9',
        RECIPIENT,
        NOW,
      )
      .catch((error: unknown) => error);

    expect(siblingError).toBeInstanceOf(NotFoundException);
    expect(absentError).toBeInstanceOf(NotFoundException);
    expect((siblingError as NotFoundException).message).toBe(
      (absentError as NotFoundException).message,
    );
    expect(tx.export_retrievals.create).not.toHaveBeenCalled();
  });
});

describe('FR-015 payer history is not readable across sibling schools', () => {
  const payment = {
    id: 'payment-1',
    status: 'paid',
    receipt_number: 'receipt-1',
    amount: '25.00',
    currency: 'KES',
    payment_method: 'bank',
    payment_reference: 'ref-1',
    payment_date: new Date('2026-08-25'),
    created_at: new Date('2026-08-25T00:00:00Z'),
    metadata: null,
    student_id: 'student-1',
    organization_id: 'school-1',
  };
  let prisma: any;
  let service: FinancePayerPaymentsService;

  beforeEach(() => {
    prisma = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
        },
      ]),
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      payments: { findFirst: jest.fn().mockResolvedValue(payment) },
      // The finance role is effective only at school-2, not at the payment's school-1.
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { role: 'finance', organization_id: 'school-2' },
          ]),
      },
      students: { findMany: jest.fn().mockResolvedValue([]) },
      guardians: { findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new FinancePayerPaymentsService(prisma, {
      receiptPdf: jest.fn(),
    } as never);
  });

  it('FR-015 a finance role at a sibling school gets not-found for another school payment', async () => {
    await expect(
      service.status(USER, payment.id, ['finance', 'admin']),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
