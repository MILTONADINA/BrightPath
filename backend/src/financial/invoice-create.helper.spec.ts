import { NotFoundException } from '@nestjs/common';
import {
  buildInvoiceCreateData,
  createFinancialInvoiceSerialized,
  findExistingInvoice,
} from './invoice-create.helper';
import { lockAndAssertInvoiceRelations } from '../finance/finance-exact-relation-guard.helper';
import { assertFinanceCohortRelationIntegrity } from '../finance/finance-relation-integrity-preflight.helper';

jest.mock('../finance/finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn(),
}));
jest.mock('../finance/finance-relation-integrity-preflight.helper', () => ({
  assertFinanceCohortRelationIntegrity: jest.fn(),
}));

const exactInvoiceGuard = lockAndAssertInvoiceRelations as jest.Mock;
const relationPreflight = assertFinanceCohortRelationIntegrity as jest.Mock;

describe('buildInvoiceCreateData money and tenant invariants', () => {
  function prismaMock(feeStructure: { id: string } | null = { id: 'fs-1' }) {
    return {
      students: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'student-1',
          organization_id: 'school-1',
        }),
      },
      academic_years: {
        findFirst: jest.fn().mockResolvedValue({ id: 'year-1' }),
      },
      fee_structures: {
        findFirst: jest.fn().mockResolvedValue(feeStructure),
      },
      tenants: {
        findUnique: jest
          .fn()
          .mockImplementation(
            ({ select }: { select: Record<string, boolean> }) =>
              select.currency
                ? Promise.resolve({ currency: 'NGN' })
                : Promise.resolve({ timezone: 'Africa/Lagos' }),
          ),
      },
    } as any;
  }

  it('uses the tenant currency and line amount as the invoice subtotal', async () => {
    const prisma = prismaMock();

    const data = await buildInvoiceCreateData(prisma, 'tenant-1', 'user-1', {
      student_id: 'student-1',
      fee_structure_id: 'fs-1',
      amount: 1250.25,
      description: 'Tuition',
    });

    expect(prisma.fee_structures.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'fs-1',
        tenant_id: 'tenant-1',
        is_active: true,
        deleted_at: null,
        OR: [{ organization_id: 'school-1' }, { organization_id: null }],
      },
      select: { id: true },
    });
    expect(data).toMatchObject({
      tenant_id: 'tenant-1',
      organization_id: 'school-1',
      subtotal: '1250.25',
      total_amount: '1250.25',
      currency: 'NGN',
    });
    expect(String(data.balance)).toBe('1250.25');
  });

  it('rejects a fee structure outside the caller tenant before building the write', async () => {
    const prisma = prismaMock(null);

    await expect(
      buildInvoiceCreateData(prisma, 'tenant-1', 'user-1', {
        student_id: 'student-1',
        fee_structure_id: 'foreign-fs',
        amount: 500,
      }),
    ).rejects.toThrow(new NotFoundException('Fee structure not found'));

    expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
  });

  it('keyless dedup includes line identity so equal-value distinct fees are both billed', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = { invoices: { findFirst } } as any;

    await findExistingInvoice(prisma, 'tenant-1', {
      student_id: 'student-1',
      amount: 5000,
      due_date: '2026-08-01',
      description: 'Transport',
      fee_structure_id: 'transport-fee',
    });

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          student_id: 'student-1',
          total_amount: '5000.00',
          invoiceItems: expect.objectContaining({
            some: {
              tenant_id: 'tenant-1',
              description: 'Transport',
              fee_structure_id: 'transport-fee',
              amount: '5000.00',
            },
          }),
        }),
      }),
    );
  });
});

describe('createFinancialInvoiceSerialized exact replay boundary', () => {
  const tenantId = '11111111-1111-4111-8111-111111111111';
  const invoiceId = '22222222-2222-4222-8222-222222222222';
  const studentId = '33333333-3333-4333-8333-333333333333';

  function createHarness(existing: Record<string, unknown> | null) {
    const invoices = {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce(existing)
        .mockResolvedValue(existing),
      create: jest.fn().mockResolvedValue({ id: invoiceId }),
    };
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      invoices,
    };
    const prisma = {
      students: {
        findFirst: jest.fn().mockResolvedValue({
          id: studentId,
          organization_id: '44444444-4444-4444-8444-444444444444',
        }),
      },
      academic_years: {
        findFirst: jest.fn().mockResolvedValue({
          id: '55555555-5555-4555-8555-555555555555',
        }),
      },
      fee_structures: { findFirst: jest.fn() },
      tenants: {
        findUnique: jest
          .fn()
          .mockImplementation(({ select }) =>
            select.currency
              ? { currency: 'KES' }
              : { timezone: 'Africa/Nairobi' },
          ),
      },
      $transaction: jest.fn((work) => work(tx)),
    };
    return { prisma, tx, invoices };
  }

  const request = {
    client_request_id: invoiceId,
    student_id: studentId,
    amount: 500,
    description: 'Tuition',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    relationPreflight.mockResolvedValue(undefined);
    exactInvoiceGuard.mockResolvedValue(undefined);
  });

  it('fails closed before replay lookup when the tenant-owned base cohort is poisoned', async () => {
    const { prisma, invoices } = createHarness({ id: invoiceId });
    relationPreflight.mockRejectedValueOnce(
      new Error('relation ownership could not be established'),
    );

    await expect(
      createFinancialInvoiceSerialized(
        prisma as never,
        tenantId,
        'user-1',
        request,
      ),
    ).rejects.toThrow(/relation ownership/);

    expect(invoices.findFirst).not.toHaveBeenCalled();
    expect(invoices.create).not.toHaveBeenCalled();
  });

  it('does not acknowledge a replay row rejected by the exact locked guard', async () => {
    const existing = { id: invoiceId, invoiceItems: [] };
    const { prisma, invoices } = createHarness(existing);
    exactInvoiceGuard.mockRejectedValueOnce(
      new Error('deep invoice relation poison'),
    );

    await expect(
      createFinancialInvoiceSerialized(
        prisma as never,
        tenantId,
        'user-1',
        request,
      ),
    ).rejects.toThrow(/deep invoice relation poison/);

    expect(exactInvoiceGuard).toHaveBeenCalledWith(
      expect.objectContaining({ invoices }),
      expect.objectContaining({
        tenantId,
        invoiceId,
        context: 'Legacy invoice-create replay result',
      }),
    );
    expect(invoices.create).not.toHaveBeenCalled();
  });

  it('proves a newly inserted invoice before publishing it', async () => {
    const { prisma, tx, invoices } = createHarness(null);

    await expect(
      createFinancialInvoiceSerialized(
        prisma as never,
        tenantId,
        'user-1',
        request,
      ),
    ).resolves.toEqual({ id: invoiceId });

    expect(invoices.create).toHaveBeenCalledTimes(1);
    expect(exactInvoiceGuard).toHaveBeenCalledWith(tx, {
      tenantId,
      invoiceId,
      context: 'Legacy created invoice',
      actorScope: undefined,
    });
  });
});
