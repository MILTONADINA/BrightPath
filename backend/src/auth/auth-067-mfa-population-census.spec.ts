/**
 * AUTH-067 (cloud wave C20, H3): the MFA-required principal population must
 * cover every role label that RolesGuard admits to a role-granting or
 * security-settings route. RolesGuard folds legacy aliases into a canonical
 * role (normalizeRole: `headmaster` -> `principal`), so a live `user_roles`
 * row carrying an alias is admitted exactly like its canonical role; the MFA
 * population must therefore recognise the same aliases, never only the exact
 * canonical spelling.
 *
 * Finance-role exceptions follow OWNER-IDENTITY-001-MFA-WIDEN (no widening in
 * release 1): finance labels admitted to no such route are out of scope here
 * and recorded, not decided, by this census.
 */
import { ROLES_KEY } from './roles.decorator';
import {
  APP_ROLES,
  ROLE_ALIASES,
  normalizeRole,
  type AppRole,
} from './app-roles';
import { principalRequiresMfa } from './mfa-required-principal.helper';
import { UserRolesController } from '../users/user-roles.controller';
import { UsersDeprovisionController } from '../users/users-deprovision.controller';
import { RolesContextsController } from './roles-contexts.controller';
import { SecurityWriteController } from '../security/security-write.controller';
import { SecurityApiKeysController } from '../security/security-api-keys.controller';
import { AuthSessionController } from './auth-session.controller';

/**
 * Handlers that grant/revoke roles or change tenant security settings
 * (require_mfa, lockout, session timeouts, login-attempt reset, API keys).
 */
const AUTHORITY_ROUTES: ReadonlyArray<
  readonly [{ readonly prototype: object; readonly name: string }, string]
> = [
  [UserRolesController, 'assignRole'],
  [UserRolesController, 'updateAccount'],
  [UserRolesController, 'setRoles'],
  [RolesContextsController, 'createRoleContext'],
  [RolesContextsController, 'updateRoleContext'],
  [RolesContextsController, 'deleteRoleContext'],
  [UsersDeprovisionController, 'remove'],
  [SecurityWriteController, 'updateSettings'],
  [SecurityWriteController, 'clearLoginAttempts'],
  [AuthSessionController, 'updateSessionSettings'],
  [SecurityApiKeysController, 'revoke'],
];

function rolesOf(target: { prototype: object }, handler: string): AppRole[] {
  const method: unknown = Reflect.get(target.prototype, handler);
  expect(typeof method).toBe('function');
  const onHandler: unknown =
    typeof method === 'function'
      ? Reflect.getMetadata(ROLES_KEY, method)
      : undefined;
  const onClass: unknown = Reflect.getMetadata(ROLES_KEY, target);
  const roles = Array.isArray(onHandler)
    ? onHandler
    : Array.isArray(onClass)
      ? onClass
      : [];
  return roles.filter((r): r is AppRole => typeof r === 'string');
}

/** Every stored label (canonical or alias) that RolesGuard maps onto `role`. */
function labelsAdmittedAs(role: AppRole): string[] {
  const labels: string[] = [];
  for (const canonical of Object.values(APP_ROLES))
    if (normalizeRole(canonical) === role) labels.push(canonical);
  for (const alias of Object.keys(ROLE_ALIASES))
    if (normalizeRole(alias) === role) labels.push(alias);
  return labels;
}

describe('AUTH-067 MFA-required population covers every label admitted to authority-changing routes', () => {
  it('AUTH-067: census — every role (and every alias RolesGuard folds into it) admitted to a role-grant or security-settings route requires MFA', () => {
    const admitted = new Set<AppRole>();
    for (const [controller, handler] of AUTHORITY_ROUTES) {
      const roles = rolesOf(controller, handler);
      expect(roles.length).toBeGreaterThan(0);
      for (const role of roles) admitted.add(role);
    }
    const uncovered: string[] = [];
    for (const role of admitted)
      for (const label of labelsAdmittedAs(role))
        for (const spelling of [label, label.toUpperCase(), ` ${label} `])
          if (!principalRequiresMfa([{ role: spelling }]))
            uncovered.push(`${spelling} (admitted as ${role})`);
    expect(uncovered).toEqual([]);
  });

  it('AUTH-067: a headmaster/headmistress/head_teacher row (RolesGuard: principal, a USER_ADMIN role) requires MFA', () => {
    for (const role of ['headmaster', 'Headmistress', ' head_teacher '])
      expect(principalRequiresMfa([{ role }])).toBe(true);
  });

  it('AUTH-067: labels outside the population stay password-only (no widening by rank, OWNER-IDENTITY-001-MFA-WIDEN)', () => {
    for (const role of [
      'deputy_principal',
      'hod',
      'head_of_department',
      'bursar',
      'university_bursar',
      'finance',
      'finance_officer',
      'accountant',
      'teacher',
      'not_a_role',
    ])
      expect(principalRequiresMfa([{ role }])).toBe(false);
  });
});
