import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FinanceUpdateFeeStructureDto } from './update-fee-structure.dto';

/**
 * Regression guard for audit finding R41-02 (HIGH): the portal sends a Partial
 * of the full fee-structure row on PATCH, which may include billing_frequency
 * and is_mandatory. Under forbidNonWhitelisted those would 400 unless declared.
 * They are now optional, validated properties on FinanceUpdateFeeStructureDto.
 */
describe('FinanceUpdateFeeStructureDto billing fields (R41-02)', () => {
  async function errorsFor(payload: Record<string, unknown>) {
    return validate(plainToInstance(FinanceUpdateFeeStructureDto, payload));
  }

  it('accepts a PATCH carrying billing_frequency + is_mandatory', async () => {
    const errors = await errorsFor({
      billing_frequency: 'monthly',
      is_mandatory: false,
    });
    expect(errors).toHaveLength(0);
  });

  it('rejects a billing_frequency over the 50-char cap', async () => {
    const errors = await errorsFor({ billing_frequency: 'x'.repeat(51) });
    expect(errors.some((e) => e.property === 'billing_frequency')).toBe(true);
  });

  it('rejects a non-boolean is_mandatory', async () => {
    const errors = await errorsFor({ is_mandatory: 'nope' });
    expect(errors.some((e) => e.property === 'is_mandatory')).toBe(true);
  });

  it('accepts an empty PATCH (all fields optional)', async () => {
    const errors = await errorsFor({});
    expect(errors).toHaveLength(0);
  });
});
