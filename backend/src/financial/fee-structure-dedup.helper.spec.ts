import { buildFeeStructureCreateData } from './fee-structure-dedup.helper';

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
