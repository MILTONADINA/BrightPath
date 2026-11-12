import { PaymentsPlansService } from './payments-plans.service';

describe('payment-plan applied storage compatibility', () => {
  it.each(['1.000', '2.000'])(
    'rejects TND %s before opening a transaction or writing a plan',
    async (totalAmount) => {
      const prisma = {
        students: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'student-1',
            organization_id: 'school-1',
          }),
        },
        // FR-009: the plan's currency is the linked invoice's recorded unit.
        invoices: {
          findFirst: jest.fn().mockResolvedValue({ currency: 'TND' }),
        },
        $transaction: jest.fn(),
      };
      const service = new PaymentsPlansService(prisma as never);

      await expect(
        service.createPaymentPlan('tenant-1', {
          studentId: 'student-1',
          invoiceId: '33333333-3333-4333-8333-333333333333',
          totalAmount,
          installmentsCount: 3,
          frequency: 'monthly',
          startDate: '2026-09-01',
          currency: 'TND',
        }),
      ).rejects.toThrow(/storage supports 3 decimal places/);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    },
  );
});
