import { PATH_METADATA } from '@nestjs/common/constants';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { FinanceFeePolicySchoolsController } from './finance-fee-policy-schools.controller';
import { FEE_POLICY_DRAFT_ROLES } from './fee-policy-controller.helper';

describe('FinanceFeePolicySchoolsController (school choices for draft authors)', () => {
  const method =
    FinanceFeePolicySchoolsController.prototype.listFeePolicySchools;

  it('is served at GET /finance/fee-policy-schools', () => {
    expect(
      Reflect.getMetadata(PATH_METADATA, FinanceFeePolicySchoolsController),
    ).toBe('finance');
    expect(Reflect.getMetadata(PATH_METADATA, method)).toBe(
      'fee-policy-schools',
    );
  });

  it('is limited to the draft-authoring roles (ADMIN, FINANCE, BURSAR)', () => {
    const roles = Reflect.getMetadata(ROLES_KEY, method) as string[];
    expect(roles).toEqual([...FEE_POLICY_DRAFT_ROLES]);
    expect(roles).toEqual(
      expect.arrayContaining([
        UserRole.ADMIN,
        UserRole.FINANCE,
        UserRole.BURSAR,
      ]),
    );
    expect(roles).toHaveLength(3);
  });
});
