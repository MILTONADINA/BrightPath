import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { VerifyReceiptStatusDto } from './verify-receipt-status.dto';

/**
 * Regression guard for R4-18: VerifyReceiptStatusDto.status was a free-form
 * @IsString() with no @IsIn whitelist, letting a caller flip a `payments` row to
 * any string (e.g. an arbitrary money-received state). status is now restricted
 * to the canonical receipt-verification vocabulary.
 */
describe('VerifyReceiptStatusDto.status whitelist (R4-18)', () => {
  async function statusErrors(value: unknown) {
    const dto = plainToInstance(VerifyReceiptStatusDto, { status: value });
    const errors = await validate(dto);
    return errors.some((e) => e.property === 'status');
  }

  it.each([
    'verified',
    'pending',
    'completed',
    'failed',
    'rejected',
    'flagged',
  ])('accepts the canonical status %s', async (status) => {
    expect(await statusErrors(status)).toBe(false);
  });

  it('rejects an arbitrary free-form status', async () => {
    expect(await statusErrors('totally-made-up')).toBe(true);
  });

  it('rejects a casing variant (whitelist is exact)', async () => {
    expect(await statusErrors('Completed')).toBe(true);
  });

  it('rejects a non-string status', async () => {
    expect(await statusErrors(42)).toBe(true);
  });
});
