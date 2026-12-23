import 'reflect-metadata';
import { handlerBindings } from '../release-catalogue/release-catalogue-binding.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import type { ReleaseApplicationNamespace } from './release-artifact.builder';
import type * as ReleaseArtifactBuilder from './release-artifact.builder';
import type * as ReleaseArtifactGraph from './release-artifact-graph';
import type * as FamilyRelease from '../common/department-family-release.helper';

type BuilderModule = typeof ReleaseArtifactBuilder;
type GraphModule = typeof ReleaseArtifactGraph;
type FamilyModule = typeof FamilyRelease;

/**
 * Independent verification of feature 13 FR-003 (BP-BLUEPRINT-0160-001),
 * the other side of the absence proof: removing the department families
 * from the release build must not remove anything else. Every HTTP binding
 * of RELEASE_CATALOGUE_ENTRIES keeps its route in the release-restricted
 * router unless the build withholds that binding's whole family (FR-003,
 * PROVISIONAL row), and the only routes the release build loses against the unrestricted (test) build are those of the
 * declared family controllers and the six legacy family handlers.
 *
 * Builds the real AppModule four times (preview mode, no provider
 * constructed), about 40 s each, so it runs at gate [84] with the other repo contracts.
 */

const HTTP_BINDING = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|ALL) \//;

interface Built {
  bindings: Map<string, string>;
  controllers: string[];
  family: FamilyModule;
}

/**
 * `bffSwitch` sets SWAGGER_EXPORT=true while app.module is imported. Its only
 * effect on the module graph (auth.module.ts) is to register the
 * BFF_WEB_SESSION_ENABLED-switched web-session and ceremony controllers, as
 * the committed OpenAPI export does, so the family change is compared alone.
 */
async function buildUnder(nodeEnv: string, bffSwitch: boolean): Promise<Built> {
  const previous = process.env.NODE_ENV;
  const previousExport = process.env.SWAGGER_EXPORT;
  process.env.NODE_ENV = nodeEnv;
  if (bffSwitch) process.env.SWAGGER_EXPORT = 'true';
  else delete process.env.SWAGGER_EXPORT;
  let builder: BuilderModule | undefined;
  let application: ReleaseApplicationNamespace | undefined;
  let family: FamilyModule | undefined;
  try {
    jest.isolateModules(() => {
      builder = jest.requireActual<BuilderModule>('./release-artifact.builder');
      jest
        .requireActual<GraphModule>('./release-artifact-graph')
        .neutralizeEnvValidation();
      application =
        jest.requireActual<ReleaseApplicationNamespace>('../app.module');
      family = jest.requireActual<FamilyModule>(
        '../common/department-family-release.helper',
      );
    });
  } finally {
    process.env.NODE_ENV = previous;
    if (previousExport === undefined) delete process.env.SWAGGER_EXPORT;
    else process.env.SWAGGER_EXPORT = previousExport;
  }
  const artifact = await builder!.createReleaseArtifactModule(
    async () => application!,
  );
  const bindings = new Map<string, string>();
  for (const controller of artifact.controllers) {
    const proto = controller.prototype as Record<string, unknown>;
    for (const name of Object.getOwnPropertyNames(proto)) {
      if (name === 'constructor') continue;
      for (const binding of handlerBindings(controller, proto[name])) {
        bindings.set(binding, `${controller.name}.${name}`);
      }
    }
  }
  return {
    bindings,
    controllers: artifact.controllers.map((c) => c.name),
    family: family!,
  };
}

interface Routed {
  bindings: ReadonlyMap<string, string>;
  controllers: readonly string[];
}

/** The declared families and whether the catalogue admits each. */
interface Families<F extends string> {
  controllers: ReadonlyMap<F, ReadonlySet<{ name: string }>>;
  handlers: ReadonlyMap<F, ReadonlySet<string>>;
  admitted: (family: F) => boolean;
}

/**
 * Owners (controller, or `Controller.handler` for a legacy door) of every family
 * the release build withholds whole: not admitted by the catalogue, and none of
 * its declared controllers or handlers routed there.
 */
function withheldOwners<F extends string>(
  release: Routed,
  families: Families<F>,
): Set<string> {
  const routed = new Set(release.bindings.values());
  const owners = new Set<string>();
  const declared = [
    ...families.controllers.keys(),
    ...families.handlers.keys(),
  ];
  for (const family of new Set(declared)) {
    const controllers = [...(families.controllers.get(family) ?? [])].map(
      (controller) => controller.name,
    );
    const handlers = [...(families.handlers.get(family) ?? [])];
    if (families.admitted(family)) continue;
    if (controllers.some((name) => release.controllers.includes(name)))
      continue;
    if (handlers.some((handler) => routed.has(handler))) continue;
    for (const owner of [...controllers, ...handlers]) owners.add(owner);
  }
  return owners;
}

/** Catalogued bindings the release build lacks and no withheld family explains. */
function unexplainedMissing<F extends string>(
  catalogued: readonly string[],
  release: Routed,
  unrestricted: Routed,
  families: Families<F>,
): string[] {
  const withheld = withheldOwners(release, families);
  return catalogued.filter((binding) => {
    if (release.bindings.has(binding)) return false;
    const owner = unrestricted.bindings.get(binding);
    if (owner === undefined) return true;
    return !withheld.has(owner) && !withheld.has(owner.split('.')[0]);
  });
}

/** The families `build` declared, as the version-controlled catalogue has them. */
function familiesOf(build: Built) {
  return {
    controllers: build.family.declaredFamilyControllers(),
    handlers: build.family.declaredFamilyHandlers(),
    admitted: build.family.familyAdmittedInCatalogue,
  };
}

/** The remaining routes a request for `binding`'s path would reach. */
function servedBy(binding: string, routes: Map<string, string>): string[] {
  const [method, path] = binding.split(' ');
  const sample = path.replace(/:[A-Za-z0-9_]+/g, 'x0');
  return [...routes.entries()]
    .filter(([candidate]) => {
      const [m, pattern] = candidate.split(' ');
      if (m !== method && m !== 'ALL') return false;
      const source = pattern
        .split('/')
        .map((seg) =>
          seg.startsWith(':')
            ? '[^/]+'
            : seg === '*'
              ? '.*'
              : seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        )
        .join('/');
      return new RegExp(`^${source}$`).test(sample);
    })
    .map(([candidate, owner]) => `${candidate} (${owner})`);
}

describe('Feature 13 FR-003 verification: admitted release routes survive the family absence', () => {
  it('every HTTP binding of RELEASE_CATALOGUE_ENTRIES outside a withheld family is routed in the release-restricted build, and the release build loses only family routes', async () => {
    const admitted = RELEASE_CATALOGUE_ENTRIES.map((e) => e.binding).filter(
      (binding) => HTTP_BINDING.test(binding),
    );
    expect(admitted.length).toBeGreaterThan(50);

    // Without the BFF switch the only admitted bindings without a route are
    // the four BffWebSessionController routes and seven ceremony routes
    // (INV-SEC-035, absent while BFF_WEB_SESSION_ENABLED is unset; ceremonies
    // additionally need BFF_CEREMONIES_ENABLED), in the release build and in
    // the unrestricted build alike: not a family effect.
    const releaseNoBff = await buildUnder('production', false);
    const unrestrictedNoBff = await buildUnder('test', false);
    const webSession = [
      'POST /api/v1/auth/web-session/login',
      'GET /api/v1/auth/web-session/status',
      'POST /api/v1/auth/web-session/refresh',
      'POST /api/v1/auth/web-session/logout',
      'POST /api/v1/auth/web-session/elevate',
      'POST /api/v1/auth/web-session/mfa/challenge',
      'POST /api/v1/auth/web-session/mfa/verify',
      'GET /api/v1/auth/web-session/mfa/factors',
      'POST /api/v1/auth/web-session/mfa/enroll',
      'POST /api/v1/auth/web-session/mfa/replace',
      'POST /api/v1/auth/web-session/setup/complete',
    ];
    // A withheld family is accepted (FR-003, PROVISIONAL row), nothing else.
    expect(
      unexplainedMissing(
        admitted,
        releaseNoBff,
        unrestrictedNoBff,
        familiesOf(releaseNoBff),
      ),
    ).toEqual(webSession);
    expect(admitted.filter((b) => !unrestrictedNoBff.bindings.has(b))).toEqual(
      webSession,
    );

    const release = await buildUnder('production', true);
    const unrestricted = await buildUnder('test', true);
    expect(webSession.map((b) => release.bindings.get(b))).toEqual([
      'BffWebSessionController.login',
      'BffWebSessionController.status',
      'BffWebSessionController.refresh',
      'BffWebSessionController.logout',
      'ElevationCeremonyController.elevate',
      'BffMfaChallengeController.challenge',
      'WebSessionMfaCeremonyController.verify',
      'BffMfaChallengeController.factors',
      'WebSessionMfaCeremonyController.enroll',
      'WebSessionMfaCeremonyController.replace',
      'RecoveryCeremonyController.completeSetup',
    ]);
    // The admitted list keeps every route in both runtimes, apart from the
    // routes of a family the release build withholds whole.
    const families = familiesOf(release);
    expect(
      unexplainedMissing(admitted, release, unrestricted, families),
    ).toEqual([]);
    expect(admitted.filter((b) => !unrestricted.bindings.has(b))).toEqual([]);

    // Whatever the release build lost belongs to a declared family
    // controller or a declared legacy family handler, and none is admitted.
    const familyControllers = new Set(
      [...release.family.declaredFamilyControllers().values()].flatMap((set) =>
        [...set].map((c) => c.name),
      ),
    );
    const legacyHandlers = new Set(
      [...release.family.declaredFamilyHandlers().values()].flatMap((set) => [
        ...set,
      ]),
    );
    // DepartmentsController is the /departments part of FR-003, made absent
    // earlier by departments/department-release-profile.helper.ts; it is the
    // only other controller a release build may drop.
    const absentByProfile = new Set([
      ...familyControllers,
      'DepartmentsController',
    ]);
    const lost = [...unrestricted.bindings.entries()].filter(
      ([binding]) => !release.bindings.has(binding),
    );
    expect(lost.length).toBeGreaterThan(250);
    expect(
      lost.filter(
        ([, owner]) =>
          !absentByProfile.has(owner.split('.')[0]) &&
          !legacyHandlers.has(owner),
      ),
    ).toEqual([]);
    const admittedSet = new Set(admitted);
    const lostAdmitted = lost
      .map(([binding]) => binding)
      .filter((binding) => admittedSet.has(binding));
    expect(
      unexplainedMissing(lostAdmitted, release, unrestricted, families),
    ).toEqual([]);
    // Every legacy handler is among the lost routes.
    const lostOwners = new Set(lost.map(([, owner]) => owner));
    expect([...legacyHandlers].filter((h) => !lostOwners.has(h))).toEqual([]);
    expect(legacyHandlers.size).toBe(6);

    // No lost family path is served by a remaining release route instead
    // (a parameterised sibling such as GET /students/:id/... would turn the
    // absent route into a call of another handler, not a 404).
    const shadowed = lost.flatMap(([binding]) =>
      servedBy(binding, release.bindings).map(
        (served) => `${binding} -> ${served}`,
      ),
    );
    // Positive control: the detector sees a parameterised sibling.
    expect(
      servedBy('GET /api/v1/students/:studentId', release.bindings).length,
    ).toBeGreaterThan(0);
    expect(shadowed).toEqual([]);

    // Controllers: the release build drops exactly the family controllers.
    const dropped = unrestricted.controllers.filter(
      (name) => !release.controllers.includes(name),
    );
    expect(dropped.filter((name) => !absentByProfile.has(name))).toEqual([]);
    expect(dropped).toContain('DepartmentsController');
    expect(
      release.controllers.filter(
        (name) => !unrestricted.controllers.includes(name),
      ),
    ).toEqual([]);
  }, 900_000);

  it('accepts a missing route only when the build withholds its whole family', () => {
    const owners: [string, string][] = [
      ['GET /withheld', 'WithheldController.list'],
      ['POST /withheld-door', 'SharedController.withheldDoor'],
      ['GET /included', 'IncludedController.list'],
      ['GET /admitted-unbuilt', 'UnbuiltController.list'],
      ['GET /half', 'HalfAController.list'],
      ['GET /door-left', 'DoorLeftController.list'],
      ['GET /no-family', 'SharedController.list'],
    ];
    const names = (...list: string[]) =>
      new Set(list.map((name) => ({ name })));
    const families: Families<string> = {
      controllers: new Map([
        ['withheld', names('WithheldController')],
        ['included', names('IncludedController')],
        ['admitted-unbuilt', names('UnbuiltController')],
        ['half', names('HalfAController', 'HalfBController')],
        ['door-left', names('DoorLeftController')],
      ]),
      handlers: new Map([
        ['withheld', new Set(['SharedController.withheldDoor'])],
        ['door-left', new Set(['SharedController.servedDoor'])],
      ]),
      admitted: (family) =>
        family === 'included' || family === 'admitted-unbuilt',
    };
    const release: Routed = {
      bindings: new Map([
        ['GET /included/other', 'IncludedController.other'],
        ['GET /half/b', 'HalfBController.list'],
        ['GET /door', 'SharedController.servedDoor'],
      ]),
      controllers: [
        'IncludedController',
        'HalfBController',
        'SharedController',
      ],
    };
    const unrestricted: Routed = {
      bindings: new Map(owners),
      controllers: [],
    };

    expect(
      unexplainedMissing(
        [...owners.map(([binding]) => binding), 'GET /nowhere'],
        release,
        unrestricted,
        families,
      ),
    ).toEqual([
      'GET /included',
      'GET /admitted-unbuilt',
      'GET /half',
      'GET /door-left',
      'GET /no-family',
      'GET /nowhere',
    ]);
  });
});
