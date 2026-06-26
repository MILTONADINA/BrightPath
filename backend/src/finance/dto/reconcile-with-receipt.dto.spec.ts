import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ReconcileWithReceiptDto } from './reconcile-with-receipt.dto';

/**
 * Regression guard: receiptNumber is persisted verbatim into
 * payments.payment_reference (`String? @db.VarChar(255)`) by
 * PaymentsWriteService.reconcile. Without @MaxLength(255) an overlong value
 * passes DTO validation and only fails at the Prisma write, surfacing as a 500
 * instead of a clean 400 VALIDATION.FAILED. Mirror the column width here.
 */
describe('ReconcileWithReceiptDto.receiptNumber', () => {
  async function errors(value: unknown) {
    const dto = plainToInstance(ReconcileWithReceiptDto, {
      receiptNumber: value,
    });
    return validate(dto);
  }

  it('accepts a normal receipt number', async () => {
    expect(await errors('MPESA-ABC123')).toHaveLength(0);
  });

  it('accepts a value exactly at the 255-char limit', async () => {
    expect(await errors('R'.repeat(255))).toHaveLength(0);
  });

  it('rejects a value over 255 chars with a maxLength error', async () => {
    const result = await errors('R'.repeat(256));
    expect(
      result.some(
        (e) =>
          e.property === 'receiptNumber' &&
          e.constraints !== undefined &&
          'maxLength' in e.constraints,
      ),
    ).toBe(true);
  });

  it('rejects an empty string', async () => {
    const result = await errors('');
    expect(result.some((e) => e.property === 'receiptNumber')).toBe(true);
  });

  it('rejects a non-string value', async () => {
    const result = await errors(12345);
    expect(result.some((e) => e.property === 'receiptNumber')).toBe(true);
  });
});
