import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BillingContactDto } from './billing-contact.dto';

describe('BillingContactDto.phone column contract', () => {
  async function phoneErrors(length: number) {
    return (
      await validate(
        plainToInstance(BillingContactDto, {
          phone: '1'.repeat(length),
        }),
      )
    ).filter((error) => error.property === 'phone');
  }

  // INV-CONTRACT-007: FinanceOrgMgmtService writes this field to
  // organizations.phone VARCHAR(20), not one of the VARCHAR(50) school columns.
  it('accepts 20 phone characters and rejects 21', async () => {
    expect(await phoneErrors(20)).toHaveLength(0);
    expect((await phoneErrors(21))[0]?.constraints).toHaveProperty('maxLength');
  });
});
