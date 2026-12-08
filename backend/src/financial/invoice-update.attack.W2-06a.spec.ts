import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FinancialFeesService } from './financial-fees.service';
import { UpdateInvoiceDto } from './financial-invoice.dto';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';

describe('W2-06a invoice PATCH payment custody', () => {
  it.each(['1000.00', '0.00', '0', 0, null, '', false, {}, [], undefined])(
    'W2-06a: the production DTO pipe refuses amount_paid=%s with 400',
    async (amount_paid) => {
      await expect(
        new BrightPathValidationPipe().transform(
          { amount_paid },
          { type: 'body', metatype: UpdateInvoiceDto },
        ),
      ).rejects.toMatchObject({ status: 400 });
    },
  );

  it('W2-06a: the production DTO pipe preserves metadata and operator status', async () => {
    const body = {
      notes: 'Reminder agreed',
      due_date: '2026-12-15',
      status: 'overdue',
    };
    await expect(
      new BrightPathValidationPipe().transform(body, {
        type: 'body',
        metatype: UpdateInvoiceDto,
      }),
    ).resolves.toEqual(body);
  });

  it.each(
    [
      { status: 'pending', amount_paid: '0', balance: '1000' },
      { status: 'paid', amount_paid: '1000', balance: '0' },
    ].flatMap((initial) =>
      ['1000', '0.00', '0', 0, null, '', false, {}, [], undefined].map(
        (requested) => ({ ...initial, requested }),
      ),
    ),
  )(
    'W2-06a: refuses amount_paid=$requested on a $status invoice without writing',
    async ({ requested, ...initial }) => {
      const invoice: Record<string, unknown> = {
        ...initial,
        total_amount: '1000',
      };
      const before = { ...invoice };
      const updateMany = jest.fn(async ({ data }) => {
        Object.assign(invoice, data);
        return { count: 1 };
      });
      const tx = {
        $queryRaw: jest.fn(async (query: Prisma.Sql) =>
          query.strings.join(' ').includes('locked_invoice AS MATERIALIZED')
            ? [{ invoices: 1n }]
            : [
                {
                  poisoned_invoice_relation: false,
                  poisoned_payment_relation: false,
                },
              ],
        ),
        invoices: {
          findFirst: jest.fn(async () => ({ ...invoice })),
          updateMany,
        },
        payments: { create: jest.fn() },
        audit_logs: { create: jest.fn() },
      };
      const module = await Test.createTestingModule({
        providers: [
          FinancialFeesService,
          {
            provide: PrismaService,
            useValue: {
              $transaction: jest.fn(async (callback) => callback(tx)),
            },
          },
        ],
      }).compile();
      try {
        const service = module.get(FinancialFeesService);
        let error: unknown;
        try {
          await service.updateInvoice('tenant-1', 'invoice-1', {
            amount_paid: requested,
          });
        } catch (caught) {
          error = caught;
        }
        expect({
          rejected: error instanceof BadRequestException,
          invoice,
          invoiceWrites: updateMany.mock.calls.length,
          paymentWrites: tx.payments.create.mock.calls.length,
          auditWrites: tx.audit_logs.create.mock.calls.length,
        }).toEqual({
          rejected: true,
          invoice: before,
          invoiceWrites: 0,
          paymentWrites: 0,
          auditWrites: 0,
        });
      } finally {
        await module.close();
      }
    },
  );
});
