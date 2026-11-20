import 'reflect-metadata';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import {
  LIBRARY_CAPABILITIES,
  type LibraryCapability,
} from '../common/capabilities/library.capabilities';
import {
  LIBRARY_CAPABILITY_KEY,
  LibraryCapabilityGuard,
} from './library-capability.guard';
import {
  LIBRARY_RELEASE_ENABLED_ROWS,
  LibraryReleaseGuard,
  isLibraryFamilyReleased,
} from './library-release-gate.guard';
import { LibraryModule } from './library.module';
import { LibraryResourcesController } from './library-resources.controller';

/**
 * FR-010 (BP-GLOBAL-AC-005): the first-school profile is online-only and a
 * library offline journey can only be a generated, allowlisted operation. On
 * the server that means no library route is released, and no library route is a
 * generic queue, sync, batch or replay endpoint that could carry arbitrary
 * queued writes. Every write is one named operation behind one capability.
 */
describe('FR-010 library is online-only in the first-school profile with no generic offline write path', () => {
  const HTTP_READ = 0;
  type Ctor = new (...args: never[]) => object;
  const controllers = Reflect.getMetadata(
    'controllers',
    LibraryModule,
  ) as Ctor[];

  function routes() {
    return controllers.flatMap((ctor) => {
      const prefix = Reflect.getMetadata(PATH_METADATA, ctor) as string;
      return Object.getOwnPropertyNames(ctor.prototype)
        .filter((name) => name !== 'constructor')
        .map((name) => ({
          controller: ctor.name,
          name,
          handler: (ctor.prototype as Record<string, object>)[name],
          prefix,
        }))
        .filter(({ handler }) => Reflect.hasMetadata(METHOD_METADATA, handler))
        .map((entry) => ({
          ...entry,
          method: Reflect.getMetadata(METHOD_METADATA, entry.handler) as number,
          path: `${entry.prefix}/${
            Reflect.getMetadata(PATH_METADATA, entry.handler) as string
          }`,
        }));
    });
  }

  it('BP-GLOBAL-AC-005 FR-010 no library row is released, so every library controller is behind the release gate before authentication', () => {
    expect(LIBRARY_RELEASE_ENABLED_ROWS).toEqual([]);
    expect(isLibraryFamilyReleased()).toBe(false);
    expect(() => new LibraryReleaseGuard().canActivate()).toThrow('Not found');
    expect(controllers.length).toBeGreaterThan(5);
    for (const ctor of controllers) {
      const guards = Reflect.getMetadata('__guards__', ctor) as unknown[];
      expect({ controller: ctor.name, first: guards?.[0] }).toEqual({
        controller: ctor.name,
        first: LibraryReleaseGuard,
      });
    }
  });

  it('BP-GLOBAL-AC-005 FR-010 no library route is a generic queue, sync, batch, replay or wildcard write endpoint', () => {
    const all = routes();
    expect(all.length).toBeGreaterThan(30);
    for (const { controller, name, path } of all) {
      expect({ route: `${controller}.${name}`, path }).toEqual({
        route: `${controller}.${name}`,
        path: expect.not.stringMatching(
          /sync|queue|batch|bulk|offline|replay|outbox|\*/i,
        ),
      });
    }
  });

  it('BP-GLOBAL-AC-005 FR-010 every library write is one named operation behind exactly one library capability from the generated vocabulary', () => {
    const writes = routes()
      .filter(
        ({ controller }) => controller !== LibraryResourcesController.name,
      )
      .filter(({ method }) => method !== HTTP_READ);
    expect(writes.length).toBeGreaterThan(20);
    for (const { controller, name, handler } of writes) {
      const capability = Reflect.getMetadata(
        LIBRARY_CAPABILITY_KEY,
        handler,
      ) as LibraryCapability | undefined;
      expect({ route: `${controller}.${name}`, listed: capability }).toEqual({
        route: `${controller}.${name}`,
        listed: expect.stringMatching(/^library\./),
      });
      expect(LIBRARY_CAPABILITIES).toContain(capability);
    }
    expect(LibraryCapabilityGuard).toBeDefined();
  });
});
