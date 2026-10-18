import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RefundsQueryDto } from './finance-list-query.dto';
import { InvoicesQueryDto } from './invoices-query.dto';
import { PaymentsQueryDto } from './payments-query.dto';

async function errorsFor<T extends object>(type: new () => T, input: object) {
  return validate(plainToInstance(type, input));
}

describe('canonical finance list query vocabularies', () => {
  it('normalizes valid invoice/payment/refund CSV filters', async () => {
    const invoices = plainToInstance(InvoicesQueryDto, {
      status: ' Pending, overdue ',
    });
    const payments = plainToInstance(PaymentsQueryDto, {
      status: ' Pending, completed ',
      method: ' MPESA, bank_transfer ',
    });
    const refunds = plainToInstance(RefundsQueryDto, {
      status: ' Pending, processed ',
    });

    await expect(validate(invoices)).resolves.toHaveLength(0);
    await expect(validate(payments)).resolves.toHaveLength(0);
    await expect(validate(refunds)).resolves.toHaveLength(0);
    expect(invoices.status).toBe('pending,overdue');
    expect(payments.status).toBe('pending,completed');
    expect(payments.method).toBe('mpesa,bank_transfer');
    expect(refunds.status).toBe('pending,processed');
  });

  it.each([
    [InvoicesQueryDto, { status: 'pendng' }, 'unknown invoice status'],
    [PaymentsQueryDto, { status: 'pending,,completed' }, 'empty status'],
    [PaymentsQueryDto, { method: 'mpesa,mpesa' }, 'duplicate method'],
    [PaymentsQueryDto, { method: 'crypto' }, 'unknown method'],
    [RefundsQueryDto, { status: 'complete' }, 'unknown refund status'],
    [RefundsQueryDto, { status: '   ' }, 'only whitespace'],
  ])('rejects %s %s (%s)', async (type, input) => {
    await expect(errorsFor(type, input)).resolves.not.toHaveLength(0);
  });

  it('requires canonical payment student UUIDs', async () => {
    const errors = await errorsFor(PaymentsQueryDto, {
      student_id: 'student-not-a-uuid',
    });
    expect(errors.some((error) => error.property === 'student_id')).toBe(true);
  });
});
