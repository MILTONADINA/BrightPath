import { lockKeylessPayment } from './financial-payment-dedup.helper';

describe('lockKeylessPayment', () => {
  const args = {
    invoiceId: 'inv-1',
    studentId: 'stu-1',
    amount: '40.00',
    paymentMethod: 'cash',
    paymentDate: new Date('2026-04-01T00:00:00.000Z'),
  };

  it('takes a transaction lock on the complete tenant-scoped natural key', async () => {
    const executeRaw = jest.fn().mockResolvedValue(1);

    await lockKeylessPayment({ $executeRaw: executeRaw } as never, 't1', args);

    const sql = executeRaw.mock.calls[0][0];
    expect(sql.strings.join(' ')).toContain('pg_advisory_xact_lock');
    expect(sql.values).toEqual([
      'financial-payment:["t1","inv-1","stu-1","40.00","cash","2026-04-01"]',
    ]);
  });

  it('does not lock a provider reference backed by database uniqueness', async () => {
    const executeRaw = jest.fn();

    await lockKeylessPayment({ $executeRaw: executeRaw } as never, 't1', {
      ...args,
      transactionReference: 'provider-ref-1',
    });

    expect(executeRaw).not.toHaveBeenCalled();
  });
});
