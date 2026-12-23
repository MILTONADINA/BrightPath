import 'reflect-metadata';
import { join, resolve } from 'node:path';
import { LIST_A_OPERATION_IDS } from '../auth/role-grants/first-school-role.catalogue';
import { IDENTITY_REQUIREMENT_IDS } from '../identity/identity-requirement-gate';
import { handlerBindings } from '../release-catalogue/release-catalogue-binding.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { ACTIVE_RELEASE_PROFILE } from '../subscriptions/release/release-operation-catalogue';
import {
  catalogueSurvival,
  type ReleaseBuildView,
  type ReleaseLists,
} from './excluded-family-route.spec-helper';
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
 * router unless it is an excluded-family operation, which must then be
 * disabled, not admissible by requirement id and on no release list or
 * profile. The only routes the release build loses against the unrestricted
 * (test) build are those of the declared family controllers and the six
 * legacy family handlers.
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

/**
 * The operation ids the hosted release root would ship, decided by its own
 * rule (backend/scripts/hosted-release-root.cjs buildAllowlist). It reads the
 * compiled catalogue and list A from dist/; the sources stand in for both.
 * The sentinel row is only in the stand-ins, so its presence in the result
 * proves no stale dist/ was read.
 */
function hostedReleaseOperationIds(): string[] {
  const backend = resolve(__dirname, '../..');
  const sentinel = 'sentinel.sources-not-dist';
  const entries = [
    ...RELEASE_CATALOGUE_ENTRIES,
    {
      catalogue_operation_id: sentinel,
      requirement_id: sentinel,
      dependencies: [],
    },
  ];
  let ids: string[] = [];
  jest.isolateModules(() => {
    jest.doMock(
      join(backend, 'dist/release-catalogue/release-catalogue.entries'),
      () => ({ RELEASE_CATALOGUE_ENTRIES: entries }),
      { virtual: true },
    );
    jest.doMock(
      join(backend, 'dist/auth/role-grants/first-school-role.catalogue'),
      () => ({ LIST_A_OPERATION_IDS: [...LIST_A_OPERATION_IDS, sentinel] }),
      { virtual: true },
    );
    const hosted = jest.requireActual<{
      buildAllowlist: (root: string) => string[];
    }>('../../scripts/hosted-release-root.cjs');
    ids = hosted.buildAllowlist(backend);
  });
  expect(ids).toContain(sentinel);
  return ids.filter((id) => id !== sentinel);
}

/**
 * Every release list and profile readable inside backend/. The practice and
 * staging generators under deploy/ add only auth, probe and operator ids to
 * these, and the staging loader drops any requirement id it does not know.
 */
function releaseLists(): ReleaseLists {
  return {
    requirementIds: new Set<string>([
      // Hosted and practice release roots.
      ...LIST_A_OPERATION_IDS,
      'BP-RELEASE-TCB-001',
      // Signed staging manifest (its finance rows are a part of list A).
      ...IDENTITY_REQUIREMENT_IDS,
    ]),
    operationIds: new Set([
      ...hostedReleaseOperationIds(),
      ...ACTIVE_RELEASE_PROFILE.enabled_operation_ids,
    ]),
  };
}

function view(release: Built, unrestricted: Built): ReleaseBuildView {
  return {
    unrestricted: unrestricted.bindings,
    release: release.bindings,
    familyControllers: release.family.declaredFamilyControllers(),
    familyHandlers: release.family.declaredFamilyHandlers(),
    familyInBuild: (id) =>
      release.family.familyInBuild(id, { NODE_ENV: 'production' }),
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
  it('every catalogued HTTP binding is routed in the release-restricted build unless it is a disabled, unlisted excluded-family operation, and the release build loses only family routes', async () => {
    const catalogued = RELEASE_CATALOGUE_ENTRIES.map((e) => e.binding).filter(
      (binding) => HTTP_BINDING.test(binding),
    );
    expect(catalogued.length).toBeGreaterThan(50);
    const lists = releaseLists();
    expect(lists.operationIds.has('meta.health.liveness')).toBe(true);

    // Without the BFF switch the only other bindings without a route are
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
    expect(
      catalogueSurvival(
        RELEASE_CATALOGUE_ENTRIES,
        view(releaseNoBff, unrestrictedNoBff),
        lists,
      ).missing,
    ).toEqual(webSession);
    expect(
      catalogued.filter((b) => !unrestrictedNoBff.bindings.has(b)),
    ).toEqual(webSession);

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
    // FR-003 (a): everything else catalogued is built in both runtimes.
    // FR-003 (b): each excluded-family operation is disabled and unlisted.
    const survival = catalogueSurvival(
      RELEASE_CATALOGUE_ENTRIES,
      view(release, unrestricted),
      lists,
    );
    expect(survival.missing).toEqual([]);
    expect(survival.refused).toEqual([]);
    expect(catalogued.filter((b) => !unrestricted.bindings.has(b))).toEqual([]);

    // Whatever the release build lost belongs to a declared family
    // controller or a declared legacy family handler.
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
    const excluded = new Set(survival.excluded);
    const mustSurvive = new Set(catalogued.filter((b) => !excluded.has(b)));
    expect(lost.filter(([binding]) => mustSurvive.has(binding))).toEqual([]);
    // Exclusion goes by controller name: no family name is also a built one.
    expect(
      release.controllers.filter((name) => familyControllers.has(name)),
    ).toEqual([]);
    // Positive control on the real builds: an admissible entry on a real
    // family route is refused.
    const familyRoutes = lost.filter(([, owner]) =>
      familyControllers.has(owner.split('.')[0]),
    );
    expect(
      catalogueSurvival(
        [
          {
            catalogue_operation_id: 'planted.family.route',
            binding: familyRoutes[0][0],
            requirement_id: LIST_A_OPERATION_IDS[0],
            dependencies: [],
          },
        ],
        view(release, unrestricted),
        lists,
      ).refused,
    ).toEqual(['planted.family.route EXCLUDED_FAMILY_ADMISSIBLE']);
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
});
