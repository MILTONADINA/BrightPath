import { MODULE_METADATA } from '@nestjs/common/constants';

// Feature 06 FR-014 DL-7: the declaration routes belong to the boarding family,
// so a release-restricted runtime registers none of them.

type Loaded = typeof import('./boarding-diet-limits.module');

type Family = typeof import('../common/department-family-release.helper');

function load(env: Record<string, string>): Loaded & { family: string[] } {
  const saved = { ...process.env };
  Object.assign(process.env, env);
  try {
    let loaded: (Loaded & { family: string[] }) | undefined;
    jest.isolateModules(() => {
      const module = jest.requireActual<Loaded>(
        './boarding-diet-limits.module',
      );
      const declared = jest
        .requireActual<Family>('../common/department-family-release.helper')
        .declaredFamilyControllers()
        .get('BP-DEPT-BOARDING-001');
      loaded = {
        ...module,
        family: [...(declared ?? [])].map((controller) => controller.name),
      };
    });
    return loaded as Loaded & { family: string[] };
  } finally {
    process.env = saved;
  }
}

const registered = (loaded: Loaded) =>
  (
    (Reflect.getMetadata(
      MODULE_METADATA.CONTROLLERS,
      loaded.BoardingDietLimitsModule,
    ) ?? []) as { name: string }[]
  ).map((controller) => controller.name);

describe('FR-014 DL-7 diet limit module', () => {
  it('registers its controller in a development or test runtime', () => {
    expect(registered(load({ NODE_ENV: 'test' }))).toEqual([
      'BoardingDietLimitsController',
    ]);
  });

  it('declares it to the boarding family and registers none in a release-restricted runtime', () => {
    const restricted = load({ NODE_ENV: 'production' });
    expect(restricted.family).toContain('BoardingDietLimitsController');
    expect(restricted.BOARDING_DIET_LIMIT_CONTROLLERS).toEqual([]);
    expect(registered(restricted)).toEqual([]);
  });
});
