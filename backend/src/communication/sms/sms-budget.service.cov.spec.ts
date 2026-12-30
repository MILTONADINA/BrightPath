import { ConflictException } from '@nestjs/common';
import { SmsBudgetService } from './sms-budget.service';

const dto = {
  intent_id: 'i1',
  max_bytes_per_message: 1120,
  max_segments_per_message: 10,
  period_segment_allowance: 100,
  period_start: '2026-01-01T00:00:00.000Z',
  period_end: '2026-12-01T00:00:00.000Z',
} as never;

function service(txError: unknown) {
  const prisma = {
    tenants: { findUnique: jest.fn().mockResolvedValue({ id: 't1' }) },
    $transaction: jest.fn().mockRejectedValue(txError),
  };
  return new SmsBudgetService(prisma as never);
}

describe('SmsBudgetService.setBudget concurrent versions', () => {
  it('maps a unique-version race to a version conflict', async () => {
    await expect(
      service(Object.assign(new Error('dup'), { code: 'P2002' })).setBudget(
        't1',
        'u1',
        dto,
      ),
    ).rejects.toThrow('SMS_BUDGET_VERSION_CONFLICT');
  });

  it('passes through an existing conflict and unknown errors unchanged', async () => {
    const conflict = new ConflictException('SMS_BUDGET_INTENT_REUSED');
    await expect(service(conflict).setBudget('t1', 'u1', dto)).rejects.toBe(
      conflict,
    );
    const other = new Error('db down');
    await expect(service(other).setBudget('t1', 'u1', dto)).rejects.toBe(other);
  });
});
