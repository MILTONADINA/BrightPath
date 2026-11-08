import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { UsersAdminController } from './users-admin.controller';
import { UserRolesController } from './user-roles.controller';

/**
 * Reproduction (candidate c1r3, INV-SEC-011): DELETE /users/:id deprovisions a
 * user (deletes user_roles rows, archives the profile, revokes sessions) but is
 * not behind RecentReauthGuard. The sibling PUT /user-roles routes that replace
 * the same user_roles rows are guarded, and INV-SEC-011 requires equivalent
 * sensitive authorization mutations to share that step-up.
 */
describe('user deprovisioning step-up wiring (c1r3, INV-SEC-011)', () => {
  it('requires recent session proof on DELETE /users/:id', () => {
    const guards = (Reflect.getMetadata(
      GUARDS_METADATA,
      UsersAdminController.prototype.remove,
    ) ?? []) as unknown[];
    expect(guards).toContain(RecentReauthGuard);
  });

  it('matches the sibling user_roles mutation that replaces the same rows', () => {
    const guards = (Reflect.getMetadata(
      GUARDS_METADATA,
      UserRolesController.prototype.updateAccount,
    ) ?? []) as unknown[];
    expect(guards).toContain(RecentReauthGuard);
  });
});
