import 'reflect-metadata';
import { HttpException } from '@nestjs/common';
import { PATH_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { readdirSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import type { ReleaseApplicationNamespace } from './release-artifact.builder';
import type * as ReleaseArtifactBuilder from './release-artifact.builder';
import type * as ReleaseArtifactGraph from './release-artifact-graph';
import type * as FamilyRelease from '../common/department-family-release.helper';

type BuilderModule = typeof ReleaseArtifactBuilder;
type GraphModule = typeof ReleaseArtifactGraph;
type FamilyModule = typeof FamilyRelease;

/**
 * Feature 13 FR-003 (BP-BLUEPRINT-0160-001, LB-06-F15, O-13-1): "A
 * department-family operation id that is absent from the active release
 * profile MUST be absent from the router, OpenAPI and navigation (LB-06-F15)
 * and MUST still be denied by the guard if it is compiled in."
 *
 * Which OpenAPI document: the one the release artifact publishes
 * (INV-AUTHZ-047, `release-artifact.builder.ts`), built from the real
 * AppModule graph in a release-restricted runtime. The committed
 * `backend/openapi.json` is the development/test contract (`swagger:export`
 * runs unrestricted) and keeps the paths so the generated clients and the
 * development screens stay verifiable.
 *
 * Reads apps/portal and backend/openapi.json, so it runs on the host at gate
 * [84] (INV-VERIFY-010). Loading the whole AppModule takes about 100 s.
 */

const REPO_ROOT = resolve(__dirname, '..', '..', '..');
const readRepo = (rel: string): string =>
  readFileSync(join(REPO_ROOT, rel), 'utf8');

const DEPARTMENT_PATH = /^\/api\/v1\/departments(?:\/|$)/;
const FAMILY_CONTROLLER_NAME =
  /^(Counseling|Welfare|Clinic|Library|Transport|Boarding|Activities|Ict|ItSupport|SecurityOps|SecurityOperationsController|SecurityRound|SecurityIncident|SecurityVisitors|FacilityWorkOrders|DisciplinaryCounseling)/;
const FAMILY_SHAPED_HREF =
  /^\/(admin\/(transport|activities|boarding|library)|library|librarian|nurse|counselor|counseling|clinic|security|matron|warden|sports|transport|boarding|activities|it)(\/|$)/;

/** The six family handlers that live in non-family controllers. */
const LEGACY_FAMILY_HANDLERS: ReadonlyArray<[string, string, string]> = [
  [
    'StudentsProfileController.getCounselingSessions',
    'get',
    '/api/v1/students/counseling/sessions',
  ],
  [
    'StudentsProfileController.createCounselingSession',
    'post',
    '/api/v1/students/counseling/sessions',
  ],
  ['SecurityOnpremController.getStats', 'get', '/api/v1/security/stats'],
  [
    'SecurityOnpremController.getGatePasses',
    'get',
    '/api/v1/security/gate-passes',
  ],
  [
    'SecurityOnpremController.getIncidents',
    'get',
    '/api/v1/security/incidents',
  ],
  [
    'SecurityWriteController.processGatePass',
    'post',
    '/api/v1/security/gate-passes/{passId}/process',
  ],
];

interface ReleaseArtifact {
  controllers: ReadonlyArray<{ name: string; prototype: object }>;
  openapi: { paths: Record<string, Record<string, unknown>> };
}

interface CatalogueOperation {
  surface: string;
  method: string;
  path: string;
  source: string;
}

/** The release artifact, assembled exactly as the release build does. */
async function releaseArtifactUnder(
  nodeEnv: string,
): Promise<{ artifact: ReleaseArtifact; family: FamilyModule }> {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = nodeEnv;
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
      // Same isolated registry, so it holds every declaration AppModule made.
      family = jest.requireActual<FamilyModule>(
        '../common/department-family-release.helper',
      );
    });
  } finally {
    process.env.NODE_ENV = previous;
  }
  const artifact = await builder!.createReleaseArtifactModule(
    async () => application!,
  );
  return { artifact, family: family! };
}

function portalNavigationSources(): Array<[string, string]> {
  const dir = 'apps/portal/src/hooks/useRoleNavigation';
  return readdirSync(join(REPO_ROOT, dir))
    .filter((name) => /\.tsx?$/.test(name))
    .map((name) => [`${dir}/${name}`, readRepo(`${dir}/${name}`)]);
}

const toOpenApiPath = (path: string) =>
  path.replace(/:([A-Za-z0-9_]+)/g, '{$1}');

function routedHandlers(controller: {
  prototype: object;
}): Array<[string, object]> {
  const proto = controller.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(proto)
    .map((name) => [name, proto[name]] as [string, unknown])
    .filter(
      (entry): entry is [string, object] =>
        entry[0] !== 'constructor' &&
        typeof entry[1] === 'function' &&
        Reflect.getMetadata(PATH_METADATA, entry[1]) !== undefined,
    );
}

/** The registered response a compiled-in handler gets, or `admitted`. */
function releaseGuardVerdict(
  controller: { prototype: object },
  handler: object,
): string {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const context = {
      getHandler: () => handler,
      getClass: () => controller,
    };
    new ReleaseAdmissionGuard(new Reflector()).canActivate(context as never);
    return 'admitted';
  } catch (error) {
    if (!(error instanceof HttpException)) return 'unexpected';
    const body = error.getResponse() as { code?: string };
    return `${error.getStatus()} ${body.code ?? ''}`;
  } finally {
    process.env.NODE_ENV = previous;
  }
}

describe('Feature 13 FR-003 absence in the release build', () => {
  it('BP-BLUEPRINT-0160-001 FR-003: every department-family operation and the /departments operations, absent from FIRST_SCHOOL_PORTAL_V1, are absent from the release artifact router and OpenAPI document and from the portal release navigation, a compiled-in family handler is still denied by the release guard, and the development contract keeps them', async () => {
    const { artifact, family } = await releaseArtifactUnder('production');
    const controllers = artifact.controllers.map((c) => c.name);
    expect(controllers.length).toBeGreaterThan(100);
    const paths = Object.keys(artifact.openapi.paths);
    expect(paths.length).toBeGreaterThan(100);

    // Router: every family module declared its controllers through the
    // release helper, all eight families are covered, and none is registered.
    const declared = family.declaredFamilyControllers();
    expect([...declared.keys()].sort()).toEqual([
      'BP-DEPT-ACTIVITY-001',
      'BP-DEPT-BOARDING-001',
      'BP-DEPT-COUNSEL-001',
      'BP-DEPT-HEALTH-001',
      'BP-DEPT-ICT-001',
      'BP-DEPT-LIBRARY-001',
      'BP-DEPT-SECURITY-001',
      'BP-DEPT-TRANSPORT-001',
    ]);
    const familyClasses = [...declared.values()].flatMap((set) => [...set]);
    const familyNames = new Set(familyClasses.map((c) => c.name));
    expect(familyNames.size).toBeGreaterThanOrEqual(95);
    expect(controllers.filter((name) => familyNames.has(name))).toEqual([]);
    expect(controllers).not.toContain('DepartmentsController');
    // No controller of a family's naming pattern escaped the helper, and the
    // non-family controllers sharing those modules stay registered.
    expect(
      controllers.filter((name) => FAMILY_CONTROLLER_NAME.test(name)),
    ).toEqual([]);
    expect(controllers).toEqual(
      expect.arrayContaining([
        'SecurityOperationsIncidentsController',
        'SecurityOnpremController',
        'SecurityMfaController',
        'StudentsProfileController',
        'DisciplinaryController',
      ]),
    );

    // Family handlers inside non-family controllers lose their route there.
    expect(
      [...family.declaredFamilyHandlers().values()]
        .flatMap((set) => [...set])
        .sort(),
    ).toEqual(LEGACY_FAMILY_HANDLERS.map(([handler]) => handler).sort());
    const stillRouted = LEGACY_FAMILY_HANDLERS.filter(([qualified]) => {
      const [owner, method] = qualified.split('.');
      const cls = artifact.controllers.find((c) => c.name === owner);
      const handler: unknown = cls ? Reflect.get(cls.prototype, method) : null;
      return (
        typeof handler !== 'function' ||
        Reflect.getMetadata(PATH_METADATA, handler) !== undefined
      );
    });
    expect(stillRouted).toEqual([]);

    // OpenAPI: every catalogued family operation (and every legacy family
    // handler) is missing from the release document and present in the
    // committed development contract, so its absence comes from the profile.
    const catalogue = (
      JSON.parse(readRepo('backend/operation-catalogue.json')) as {
        operations: CatalogueOperation[];
      }
    ).operations.filter((op) => op.surface === 'backend-http');
    const sourceText = new Map<string, string>();
    const declaresFamilyController = (source: string): boolean => {
      if (!sourceText.has(source)) sourceText.set(source, readRepo(source));
      const text = sourceText.get(source)!;
      return [...familyNames].some((name) =>
        new RegExp(`export class ${name}\\b`).test(text),
      );
    };
    const familyOperations: Array<[string, string]> = [
      ...catalogue
        .filter((op) => declaresFamilyController(op.source))
        .map((op): [string, string] => [
          op.method.toLowerCase(),
          toOpenApiPath(op.path),
        ]),
      ...LEGACY_FAMILY_HANDLERS.map(([, method, path]): [string, string] => [
        method,
        path,
      ]),
    ];
    expect(familyOperations.length).toBeGreaterThan(250);
    const committed = (
      JSON.parse(readRepo('backend/openapi.json')) as ReleaseArtifact['openapi']
    ).paths;
    expect(
      familyOperations.filter(
        ([method, path]) =>
          artifact.openapi.paths[path]?.[method] !== undefined,
      ),
    ).toEqual([]);
    expect(
      familyOperations.filter(
        ([method, path]) => committed[path]?.[method] === undefined,
      ),
    ).toEqual([]);
    expect(paths.filter((p) => DEPARTMENT_PATH.test(p))).toEqual([]);
    expect(
      Object.keys(committed)
        .filter((p) => DEPARTMENT_PATH.test(p))
        .sort(),
    ).toEqual([
      '/api/v1/departments',
      '/api/v1/departments/bulk',
      '/api/v1/departments/{id}',
      '/api/v1/departments/{id}/stats',
    ]);
    expect(paths).toEqual(
      expect.arrayContaining([
        '/api/v1/platform/incidents',
        '/api/v1/security/mfa/{userId}/status',
      ]),
    );

    // Guard: compiled in anyway, every routed family handler is refused by
    // the global release guard with a registered response (O-53-4).
    const verdicts = familyClasses.flatMap((cls) =>
      routedHandlers(cls).map(
        ([name, handler]) =>
          [`${cls.name}.${name}`, releaseGuardVerdict(cls, handler)] as const,
      ),
    );
    expect(verdicts.length).toBeGreaterThan(250);
    expect(
      verdicts.filter(
        ([, verdict]) =>
          verdict !== '503 RELEASE_AUTHORITY_UNAVAILABLE' &&
          verdict !== '404 RELEASE.OPERATION.DISABLED',
      ),
    ).toEqual([]);

    // Navigation: the portal release profile lists /departments ABSENT and
    // filters its route and the Staff screen's tab; every family-shaped
    // navigation entry is listed in the family navigation profile, no family
    // is enabled there, the candidate builder applies that filter, and no
    // operation binding of the rendered navigation opens a family screen.
    const profile = readRepo(
      'apps/portal/src/routes/release-profile-routes.ts',
    );
    expect(profile).toMatch(/"\/departments": "ABSENT"/);
    expect(readRepo('apps/portal/src/routes/shared.routes.tsx')).toContain(
      'routesInBuild([rbacRoute("/departments", Departments)])',
    );
    const staff = readRepo('apps/portal/src/pages/Staff.tsx');
    expect(staff).toContain(
      'const DEPARTMENTS_IN_BUILD = portalRouteInBuild("/departments");',
    );
    expect(staff.match(/\{DEPARTMENTS_IN_BUILD && \(/g)).toHaveLength(2);
    const navigation = portalNavigationSources();
    expect(navigation.length).toBeGreaterThan(3);
    const hrefs = navigation.flatMap(([, source]) =>
      [...source.matchAll(/href:\s*["'`]([^"'`]+)["'`]/g)].map((m) => m[1]),
    );
    expect(hrefs.filter((href) => href === '/departments')).toEqual([]);
    const familyProfile = readRepo(
      'apps/portal/src/routes/release-profile-families.ts',
    );
    const familyShaped = hrefs.filter((href) => FAMILY_SHAPED_HREF.test(href));
    expect(familyShaped.length).toBeGreaterThanOrEqual(16);
    expect(
      familyShaped.filter(
        (href) => !familyProfile.includes(`"${href}": "BP-DEPT-`),
      ),
    ).toEqual([]);
    expect(familyProfile).toContain('new Set<DepartmentFamilyId>();');
    expect(
      readRepo('apps/portal/src/hooks/useRoleNavigation/useRoleNavigation.ts'),
    ).toContain('if (!navigationEntryInBuild(item.href, mode)) return;');
    const bindings = readRepo(
      'apps/portal/src/components/navigation/capability-projection/navOperationBindings.ts',
    );
    expect(
      familyShaped.filter((href) => bindings.includes(`'${href}'`)),
    ).toEqual([]);
  }, 300_000);
});
