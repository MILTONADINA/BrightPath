import { NotFoundException } from '@nestjs/common';
import {
  buildInvoiceCreateData,
  findExistingInvoice,
} from './invoice-create.helper';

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
      subtotal: 1250.25,
      total_amount: 1250.25,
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
          total_amount: 5000,
          invoiceItems: {
            some: {
              description: 'Transport',
              fee_structure_id: 'transport-fee',
              amount: 5000,
            },
          },
        }),
      }),
    );
  });
});
