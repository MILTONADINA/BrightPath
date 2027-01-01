/** Feature 48 J175: a restricted fund is drafted only in a ledger currency. */
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  RestrictedFundDraftDto,
  RestrictedFundUpdateDto,
} from './dto/restricted-fund.dto';

const refusedOn = async (
  type: typeof RestrictedFundDraftDto | typeof RestrictedFundUpdateDto,
  currency: string,
) =>
  (await validate(plainToInstance(type, { currency }) as object))
    .map((error) => error.property)
    .includes('currency');

describe.each([RestrictedFundDraftDto, RestrictedFundUpdateDto])(
  'restricted fund currency (%p)',
  (type) => {
    it.each(['MGA', 'SOS', 'UGX', 'TND'])('accepts %s', async (currency) => {
      expect(await refusedOn(type, currency)).toBe(false);
    });

    it.each(['XXX', 'JPY', 'kes'])('refuses %s', async (currency) => {
      expect(await refusedOn(type, currency)).toBe(true);
    });
  },
);
