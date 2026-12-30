import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { RequestMethod, Type } from '@nestjs/common';
import { SecurityModule } from './security.module';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { LIST_A_OPERATION_IDS } from '../auth/role-grants/first-school-role.catalogue';

// Inspect the production module, not a test-only controller. The attack found
// 404 on the product read surface despite durable lockout facts being written.
describe('SEC-092 product lockout visibility', () => {
  it('registers GET /security/lockouts in the production security module', () => {
    const controllers: Type<object>[] = Reflect.getMetadata(
      'controllers',
      SecurityModule,
    );
    const routes = controllers.flatMap((controller) => {
      const prefix: string = Reflect.getMetadata(PATH_METADATA, controller);
      const prototype = controller.prototype;
      return Object.getOwnPropertyNames(prototype).flatMap((name) => {
        const handler: unknown = Object.getOwnPropertyDescriptor(
          prototype,
          name,
        )?.value;
        if (typeof handler !== 'function') return [];
        if (
          Reflect.getMetadata(METHOD_METADATA, handler) !== RequestMethod.GET
        ) {
          return [];
        }
        return [`/${prefix}/${Reflect.getMetadata(PATH_METADATA, handler)}`];
      });
    });
    expect(routes).toContain('/security/lockouts');
  });

  it('has its own tenant-read release requirement, without widening the school password journey', () => {
    const entry = RELEASE_CATALOGUE_ENTRIES.find(
      (row) => row.binding === 'GET /api/v1/security/lockouts',
    );
    expect(entry?.catalogue_operation_id).toBe('security.lockouts.read');
    expect(entry?.requirement_id).toBe('BP-IDENTITY-LOCKOUT-READ-001');
    expect(entry?.acceptance_ids).toEqual(['BP-IDENTITY-LOCKOUT-READ-AC-001']);
    expect(entry?.scope_kind).toBe('TENANT');
    expect(entry?.effect_class).toBe('NONE');
    const schoolRequirements = new Set<string>(LIST_A_OPERATION_IDS);
    expect(schoolRequirements.has(entry?.requirement_id ?? '')).toBe(false);
  });
});
