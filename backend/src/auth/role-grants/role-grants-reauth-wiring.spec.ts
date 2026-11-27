import 'reflect-metadata';
import { RequestMethod } from '@nestjs/common';
import { GUARDS_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import { RoleGrantsController } from './role-grants.controller';
import { RecentReauthGuard } from '../recent-reauth.guard';
import { elevationPurposeFor } from '../web-credentials/elevation-purpose-routes';

describe('canonical grant mutation step-up wiring', () => {
  const prototype = RoleGrantsController.prototype;
  const mutations = Object.getOwnPropertyNames(prototype).filter((name) => {
    const handler = prototype[name];
    return (
      typeof handler === 'function' &&
      [
        RequestMethod.POST,
        RequestMethod.PUT,
        RequestMethod.PATCH,
        RequestMethod.DELETE,
      ].includes(Reflect.getMetadata(METHOD_METADATA, handler))
    );
  });
  it('covers all four mutation routes', () =>
    expect(mutations).toHaveLength(4));
  it.each(mutations)(
    'gates %s with the existing purpose-bound guard',
    (name) => {
      expect(Reflect.getMetadata(GUARDS_METADATA, prototype[name])).toContain(
        RecentReauthGuard,
      );
      // INV-AUTHZ-044: platform grants use the platform-scope purpose.
      expect(elevationPurposeFor(RoleGrantsController.name, name)).toBe(
        name.endsWith('Platform') ? 'PLATFORM_ROLE_GRANT' : 'ROLE_GRANT',
      );
    },
  );
});
