/**
 * Feature 39 FR-008: a release-restricted runtime refuses to start on a mounted
 * route that has no catalogue entry. The five sign-up ceremony routes have none
 * until a register row describes self sign-up, so such a build must not mount
 * them.
 */
import 'reflect-metadata';
import type { Type } from '@nestjs/common';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { handlerBindings } from '../release-catalogue/release-catalogue-binding.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';

function mountedUnder(env: Record<string, string | undefined>): Type[] {
  const saved = process.env;
  const next: NodeJS.ProcessEnv = { ...saved, ...env };
  for (const key of [
    'VERCEL',
    'VERCEL_ENV',
    'SWAGGER_EXPORT',
    ...Object.keys(env),
  ])
    if (env[key] === undefined) delete next[key];
  process.env = next;
  try {
    let controllers: Type[] = [];
    jest.isolateModules(() => {
      const { SignupIntegrationModule } = jest.requireActual<
        typeof import('./signup-integration.module')
      >('./signup-integration.module');
      controllers = Reflect.getMetadata(
        'controllers',
        SignupIntegrationModule,
      ) as Type[];
    });
    return controllers;
  } finally {
    process.env = saved;
  }
}

const names = (controllers: Type[]) => controllers.map((c) => c.name).sort();
const BOTH = ['SchoolStandingController', 'SignupPersonBffController'];

describe('where the sign-up ceremony routes are mounted', () => {
  it.each([
    ['production', { NODE_ENV: 'production' }],
    ['an unset NODE_ENV', { NODE_ENV: undefined }],
    ['a Vercel deployment', { NODE_ENV: 'test', VERCEL: '1' }],
  ])('leaves them out under %s', (_, env) => {
    expect(names(mountedUnder(env))).toEqual(['SchoolStandingController']);
  });

  it('mounts no route the shared catalogue lacks in a release build', () => {
    const catalogued = new Set(RELEASE_CATALOGUE_ENTRIES.map((e) => e.binding));
    const bindings = discoverReleaseControllers(
      mountedUnder({ NODE_ENV: 'production' }),
    ).flatMap((controller) =>
      controller.handlers.flatMap((handler) =>
        handlerBindings(controller.metatype, handler),
      ),
    );
    expect(bindings.length).toBeGreaterThan(0);
    expect(bindings.filter((binding) => !catalogued.has(binding))).toEqual([]);
  });

  it.each([
    ['development', { NODE_ENV: 'development' }],
    ['test', { NODE_ENV: 'test' }],
    [
      'the non-serving OpenAPI export',
      { NODE_ENV: 'production', SWAGGER_EXPORT: 'true' },
    ],
  ])('keeps them in %s', (_, env) => {
    expect(names(mountedUnder(env))).toEqual(BOTH);
  });
});
