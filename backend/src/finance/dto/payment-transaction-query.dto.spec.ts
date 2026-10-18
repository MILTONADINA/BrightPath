import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PaymentTransactionQueryDto } from './payment-transaction-query.dto';

const errorsFor = (status: string) =>
  validate(plainToInstance(PaymentTransactionQueryDto, { status }));

describe('PaymentTransactionQueryDto status contract', () => {
  it.each(['pending', 'completed', 'refunded', 'disputed'])(
    'accepts canonical status %s',
    async (status) => {
      await expect(errorsFor(status)).resolves.toHaveLength(0);
    },
  );

  it.each(['complete', '', ' pending', 'pending,failed'])(
    'rejects silent no-match status %j',
    async (status) => {
      await expect(errorsFor(status)).resolves.not.toHaveLength(0);
    },
  );
});
