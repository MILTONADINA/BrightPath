/**
 * Feature 39 FR-008: a release-restricted runtime refuses to start on a mounted
 * route that has no catalogue entry, and on a catalogue entry that has no
 * compiled route. The sign-up entries are all joined, so every runtime mounts
 * their routes; admission is what refuses them (signup-release-refusal.spec.ts).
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
const ALL = [
  'SchoolStandingController',
  'SignupPersonBffController',
  'SignupSchoolOfferController',
];

describe('where the sign-up ceremony routes are mounted', () => {
  it.each([
    ['production', { NODE_ENV: 'production' }],
    ['an unset NODE_ENV', { NODE_ENV: undefined }],
    ['a Vercel deployment', { NODE_ENV: 'test', VERCEL: '1' }],
    ['development', { NODE_ENV: 'development' }],
    ['test', { NODE_ENV: 'test' }],
  ])('mounts every controller under %s', (_, env) => {
    expect(names(mountedUnder(env))).toEqual(ALL);
  });

  it('mounts exactly the sign-up routes the shared catalogue lists in a release build', () => {
    const listed = RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
      entry.catalogue_operation_id.startsWith('signup.'),
    ).map((entry) => entry.binding);
    const bindings = discoverReleaseControllers(
      mountedUnder({ NODE_ENV: 'production' }),
    ).flatMap((controller) =>
      controller.handlers.flatMap((handler) =>
        handlerBindings(controller.metatype, handler),
      ),
    );
    expect(listed).toHaveLength(7);
    expect([...bindings].sort()).toEqual([...listed].sort());
  });
});
