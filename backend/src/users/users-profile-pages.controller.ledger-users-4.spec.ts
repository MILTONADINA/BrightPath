import 'reflect-metadata';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { UsersProfilePagesController } from './users-profile-pages.controller';

/**
 * Ledger users-4 (REFUTED): GET /users/profiles-with-roles/page admits the
 * closed controller list only. No spec or document grants ORG_ADMIN this read,
 * and a role label never creates authority, so ORG_ADMIN stays refused.
 */
describe('ledger users-4: profiles-with-roles/page role gate', () => {
  const admitted: string[] =
    Reflect.getMetadata(
      ROLES_KEY,
      UsersProfilePagesController.prototype.list,
    ) ?? [];

  it('refuses ORG_ADMIN on the page read', () => {
    expect(admitted).not.toContain(UserRole.ORG_ADMIN);
  });

  it('admits exactly the closed ADMIN, OWNER and PRINCIPAL list', () => {
    expect([...admitted].sort()).toEqual(
      [UserRole.ADMIN, UserRole.OWNER, UserRole.PRINCIPAL].sort(),
    );
  });
});
