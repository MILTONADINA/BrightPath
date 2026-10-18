import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FinanceCreateFeeStructureDto } from './create-fee-structure.dto';

/**
 * Regression guard for audit finding R41-02 (HIGH): the fee structure DTO
 * omitted billing_frequency (a NOT-NULL VarChar(50) column the wired portal
 * hook always POSTs) and is_mandatory, so under the global forbidNonWhitelisted
 * ValidationPipe every "Create Fee Structure" request 400'd on the
 * non-whitelisted billing_frequency property. billing_frequency is now a
 * declared, required property (and is_mandatory an optional boolean), so the
 * portal payload validates and the column is satisfied.
 */
describe('FinanceCreateFeeStructureDto billing fields (R41-02)', () => {
  const ACADEMIC_YEAR_ID = '22222222-2222-4222-8222-222222222222';
  const GRADE_LEVEL_ID = '33333333-3333-4333-8333-333333333333';

  function build(overrides: Record<string, unknown> = {}) {
    return plainToInstance(FinanceCreateFeeStructureDto, {
      name: 'Tuition Fee - Term 1',
      category: 'tuition',
      // INV-MONEY-002: fees.amount is @db.Decimal — an exact decimal STRING
      // crosses the boundary, never a JSON number (which IEEE-754 could round).
      amount: '25000.00',
      billing_frequency: 'termly',
      is_mandatory: true,
      academic_year_id: ACADEMIC_YEAR_ID,
      grade_level_id: GRADE_LEVEL_ID,
      ...overrides,
    });
  }

  async function errorsFor(overrides: Record<string, unknown>) {
    return validate(build(overrides));
  }

  it('accepts a full portal payload (with billing_frequency + is_mandatory)', async () => {
    const errors = await errorsFor({});
    expect(errors).toHaveLength(0);
  });

  it('rejects a payload missing billing_frequency', async () => {
    const errors = await errorsFor({ billing_frequency: undefined });
    expect(errors.some((e) => e.property === 'billing_frequency')).toBe(true);
  });

  it('rejects an empty billing_frequency', async () => {
    const errors = await errorsFor({ billing_frequency: '' });
    expect(errors.some((e) => e.property === 'billing_frequency')).toBe(true);
  });

  it('rejects a billing_frequency over the 50-char cap', async () => {
    const errors = await errorsFor({ billing_frequency: 'x'.repeat(51) });
    expect(errors.some((e) => e.property === 'billing_frequency')).toBe(true);
  });

  it('rejects a non-boolean is_mandatory', async () => {
    const errors = await errorsFor({ is_mandatory: 'yes' });
    expect(errors.some((e) => e.property === 'is_mandatory')).toBe(true);
  });

  it('accepts an omitted is_mandatory (optional, defaults at the DB)', async () => {
    const errors = await errorsFor({ is_mandatory: undefined });
    expect(errors).toHaveLength(0);
  });
});
