import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PlatformSubscriptionInvoiceUpdateDto } from './platform-subscription-invoice-update.dto';

describe('PlatformSubscriptionInvoiceUpdateDto', () => {
  it('accepts operator-owned states and a strict calendar day', async () => {
    const dto = plainToInstance(PlatformSubscriptionInvoiceUpdateDto, {
      status: 'cancelled',
      due_date: '2026-09-10',
    });
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it.each(['paid', 'overdue', 'draft'])(
    'rejects derived state %s',
    async (status) => {
      const errors = await validate(
        plainToInstance(PlatformSubscriptionInvoiceUpdateDto, { status }),
      );
      expect(errors).toHaveLength(1);
    },
  );

  it('rejects an offset instant for an @db.Date due day', async () => {
    const errors = await validate(
      plainToInstance(PlatformSubscriptionInvoiceUpdateDto, {
        due_date: '2026-09-10T00:00:00+03:00',
      }),
    );
    expect(errors).toHaveLength(1);
  });
});
