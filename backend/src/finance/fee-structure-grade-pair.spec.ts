import { ConflictException } from '@nestjs/common';
import { assertFeeStructureGradePair } from './fee-structure-grade-pair.helper';

describe('fee structure grade organization pairing', () => {
  const fee = {
    tenant_id: 'tenant-1',
    organization_id: 'school-1',
    grade_level_id: 'grade-1',
  };

  it('accepts an exact tenant/school pair', () => {
    expect(() =>
      assertFeeStructureGradePair({
        ...fee,
        grade_levels: {
          tenant_id: 'tenant-1',
          organization_id: 'school-1',
        },
      }),
    ).not.toThrow();
  });

  it.each([
    [{ tenant_id: 'tenant-2', organization_id: 'school-1' }],
    [{ tenant_id: 'tenant-1', organization_id: 'school-2' }],
    [null],
  ])('fails closed for a corrupt joined grade %p', (grade_levels) => {
    expect(() => assertFeeStructureGradePair({ ...fee, grade_levels })).toThrow(
      ConflictException,
    );
  });
});
