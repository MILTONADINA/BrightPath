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
        $transaction: jest.fn(),
      };
      const service = new PaymentsPlansService(prisma as never);

      await expect(
        service.createPaymentPlan('tenant-1', {
          studentId: 'student-1',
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
