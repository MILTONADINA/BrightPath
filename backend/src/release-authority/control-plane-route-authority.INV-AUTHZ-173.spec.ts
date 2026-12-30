import { RequestMethod, type Type } from '@nestjs/common';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { RolesGuard } from '../auth/roles.guard';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { TenantPlatformLifecycleController } from '../domain-persistence/tenant-platform-lifecycle.controller';
import { TenantProvisioningOperatorGuard } from '../domain-persistence/tenant-provisioning-operator.guard';
import { TenantProvisioningStepUpGuard } from '../domain-persistence/tenant-provisioning-step-up.guard';
import { CONTROL_PLANE_V2_ROUTES } from './boot-policy-v2.helper';
import { ReleaseAuthorityControlController } from './release-authority-control.controller';

/**
 * INV-AUTHZ-173: every control-plane route the v2 boot policy admits is
 * authorized from an authority the product issues (the role-grant store, the
 * bound step-up, the release-owner act), never from a user_roles label gate.
 * The bootstrap operator holds only a PLATFORM access grant, so a label gate
 * in front of one of these routes makes it unreachable in every hosted
 * deployment while seeded-label tests stay green.
 */
const CONTROLLERS: readonly Type<object>[] = [
  TenantPlatformLifecycleController,
  ReleaseAuthorityControlController,
];

type Handler = {
  key: string;
  handler: object;
  guards: readonly unknown[];
};

function routePath(...parts: string[]): string {
  return `/${parts
    .flatMap((part) => part.split('/'))
    .filter(Boolean)
    .join('/')}`;
}

function handlers(): Handler[] {
  return CONTROLLERS.flatMap((controller) => {
    const base: string = Reflect.getMetadata(PATH_METADATA, controller);
    const classGuards: unknown[] =
      Reflect.getMetadata(GUARDS_METADATA, controller) ?? [];
    const proto: Record<string, unknown> = controller.prototype;
    return Object.getOwnPropertyNames(proto).flatMap((name) => {
      const handler = proto[name];
      if (typeof handler !== 'function') return [];
      const path: string | undefined = Reflect.getMetadata(
        PATH_METADATA,
        handler,
      );
      if (path === undefined) return [];
      const method: RequestMethod = Reflect.getMetadata(
        METHOD_METADATA,
        handler,
      );
      const methodGuards: unknown[] =
        Reflect.getMetadata(GUARDS_METADATA, handler) ?? [];
      return [
        {
          key: `${RequestMethod[method]} ${routePath('api/v1', base, path)}`,
          handler,
          guards: [...classGuards, ...methodGuards],
        },
      ];
    });
  });
}

function labelGated(entry: Handler): boolean {
  return (
    entry.guards.includes(RolesGuard) &&
    Reflect.getMetadata(SKIP_ROLES_KEY, entry.handler) !== true
  );
}

function find(key: string): Handler {
  const matches = handlers().filter((entry) => entry.key === key);
  expect(matches.map((entry) => entry.key)).toEqual([key]);
  return matches[0];
}

describe('INV-AUTHZ-173 control-plane routes carry no role-label gate', () => {
  it.each(CONTROL_PLANE_V2_ROUTES.map(([method, path]) => `${method} ${path}`))(
    '%s resolves to exactly one handler with no user_roles label gate',
    (key) => {
      expect(labelGated(find(key))).toBe(false);
    },
  );

  it('the provisioning write keeps its grant-store step-up guard', () => {
    const write = find('POST /api/v1/platform/tenants/provision');
    expect(write.guards).toContain(TenantProvisioningStepUpGuard);
  });

  it('the provisioning status read is authorized from the grant store, not a label', () => {
    const read = find('GET /api/v1/platform/tenants/provision/:intentId');
    expect(labelGated(read)).toBe(false);
    expect(read.guards).toContain(TenantProvisioningOperatorGuard);
  });
});
