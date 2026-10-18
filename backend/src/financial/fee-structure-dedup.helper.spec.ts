import {
  buildFeeStructureCreateData,
  legacyFeeStructureEffectMatches,
} from './fee-structure-dedup.helper';

describe('buildFeeStructureCreateData', () => {
  it('persists the whitelisted fee_type instead of silently dropping it', () => {
    expect(
      buildFeeStructureCreateData('tenant-1', {
        academic_year_id: 'year-1',
        name: 'Tuition',
        category: 'tuition',
        amount: 5000,
        billing_frequency: 'termly',
        fee_type: 'recurring',
      }),
    ).toMatchObject({
      tenant_id: 'tenant-1',
      fee_type: 'recurring',
    });
  });
});

describe('legacy fee replay complete-effect comparison', () => {
  const existing = {
    amount: '5000.00',
    billing_frequency: 'termly',
    fee_type: 'recurring',
    is_mandatory: true,
    is_active: true,
  };

  it('accepts an exact semantic replay', () => {
    expect(
      legacyFeeStructureEffectMatches(existing, {
        amount: '5000.00',
        billing_frequency: 'termly',
        fee_type: 'recurring',
      }),
    ).toBe(true);
  });

  it.each([
    ['amount', '5001.00'],
    ['billing_frequency', 'monthly'],
    ['fee_type', 'one_off'],
    ['is_mandatory', false],
    ['is_active', false],
  ])('rejects changed effect field %s', (field, value) => {
    expect(
      legacyFeeStructureEffectMatches(existing, {
        amount: '5000.00',
        billing_frequency: 'termly',
        fee_type: 'recurring',
        [field]: value,
      }),
    ).toBe(false);
  });
});
