import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { RolesContextsController } from './roles-contexts.controller';
import { RecentReauthGuard } from './recent-reauth.guard';

describe('role-context mutation reauthentication wiring', () => {
  it.each([
    ['createRoleContext'],
    ['updateRoleContext'],
    ['deleteRoleContext'],
  ] as const)('requires recent session proof on %s', (method) => {
    const guards = (Reflect.getMetadata(
      GUARDS_METADATA,
      RolesContextsController.prototype[method],
    ) ?? []) as unknown[];
    expect(guards).toContain(RecentReauthGuard);
  });

  it('keeps the read-only inventory free of the mutation step-up gate', () => {
    const guards = (Reflect.getMetadata(
      GUARDS_METADATA,
      RolesContextsController.prototype.getAllContexts,
    ) ?? []) as unknown[];
    expect(guards).not.toContain(RecentReauthGuard);
  });
});
