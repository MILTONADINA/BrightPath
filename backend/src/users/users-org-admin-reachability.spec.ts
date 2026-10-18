import { ProfilesController } from './profiles.controller';
import { UserRolesController } from './user-roles.controller';
import { UsersAdminController } from './users-admin.controller';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('organization-admin user-management reachability (INV-AUTHZ-002)', () => {
  it.each([
    [UsersAdminController, 'getProfilesWithRoles'],
    [UsersAdminController, 'findAll'],
    [UsersAdminController, 'findOne'],
    [UsersAdminController, 'update'],
    [ProfilesController, 'update'],
    [UserRolesController, 'listAssignableRoles'],
    [UserRolesController, 'listRoles'],
    [UserRolesController, 'assignRole'],
    [UserRolesController, 'setRoles'],
    [UserRolesController, 'updateAccount'],
  ] as const)('%s.%s admits canonical org_admin', (controller, method) => {
    const roles = (Reflect.getMetadata(
      ROLES_KEY,
      controller.prototype[method],
    ) ?? []) as string[];
    expect(roles).toContain(UserRole.ORG_ADMIN);
  });

  it('does not widen org_admin into the provisioning endpoint', () => {
    const roles = (Reflect.getMetadata(
      ROLES_KEY,
      UsersAdminController.prototype.create,
    ) ?? []) as string[];
    expect(roles).not.toContain(UserRole.ORG_ADMIN);
  });
});
