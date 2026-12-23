import { APP_ROLES, getAllRoles, type AppRole } from '../auth/app-roles';
import { GOVERNANCE_ROUTE_ROLES } from './university-governance-roles';

/** Route admission of the governance controllers: who RolesGuard lets through. */
describe('GOVERNANCE_ROUTE_ROLES', () => {
  const outside: readonly AppRole[] = [
    APP_ROLES.VENDOR,
    APP_ROLES.PLATFORM_ADMIN,
    APP_ROLES.PARENT,
    APP_ROLES.STUDENT,
  ];

  it('admits every role except vendor, platform administrator, parent and student, once each', () => {
    const expected = getAllRoles().filter((role) => !outside.includes(role));
    expect([...GOVERNANCE_ROUTE_ROLES].sort()).toEqual(expected.sort());
  });
});
