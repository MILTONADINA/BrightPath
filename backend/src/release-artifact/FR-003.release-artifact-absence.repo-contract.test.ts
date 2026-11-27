import 'reflect-metadata';
import { readdirSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import type { ReleaseApplicationNamespace } from './release-artifact.builder';
import type * as ReleaseArtifactBuilder from './release-artifact.builder';
import type * as ReleaseArtifactGraph from './release-artifact-graph';

type BuilderModule = typeof ReleaseArtifactBuilder;
type GraphModule = typeof ReleaseArtifactGraph;

/**
 * Feature 13 FR-003 (LB-06-F15, O-13-1): a department operation absent from
 * the active release profile is absent from the router, the OpenAPI document
 * and the navigation of the release build.
 *
 * Which OpenAPI document: the one the release artifact publishes
 * (INV-AUTHZ-047, `release-artifact.builder.ts`), built from the real
 * AppModule graph in a release-restricted runtime. The committed
 * `backend/openapi.json` is the development/test contract (`swagger:export`
 * runs unrestricted) and keeps the paths so the generated clients and the
 * development screen stay verifiable.
 *
 * Reads apps/portal and backend/openapi.json, so it runs on the host at gate
 * [84] (INV-VERIFY-010). Loading the whole AppModule takes about 100 s.
 */

const REPO_ROOT = resolve(__dirname, '..', '..', '..');
const readRepo = (rel: string): string =>
  readFileSync(join(REPO_ROOT, rel), 'utf8');

const DEPARTMENT_PATH = /^\/api\/v1\/departments(?:\/|$)/;

interface ReleaseArtifact {
  controllers: ReadonlyArray<{ name: string }>;
  openapi: { paths: Record<string, unknown> };
}

/** The release artifact, assembled exactly as the release build does. */
async function releaseArtifactUnder(nodeEnv: string): Promise<ReleaseArtifact> {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = nodeEnv;
  let builder: BuilderModule | undefined;
  let application: ReleaseApplicationNamespace | undefined;
  try {
    jest.isolateModules(() => {
      builder = jest.requireActual<BuilderModule>('./release-artifact.builder');
      jest
        .requireActual<GraphModule>('./release-artifact-graph')
        .neutralizeEnvValidation();
      application =
        jest.requireActual<ReleaseApplicationNamespace>('../app.module');
    });
  } finally {
    process.env.NODE_ENV = previous;
  }
  return builder!.createReleaseArtifactModule(async () => application!);
}

function portalNavigationSources(): Array<[string, string]> {
  const dir = 'apps/portal/src/hooks/useRoleNavigation';
  return readdirSync(join(REPO_ROOT, dir))
    .filter((name) => /\.tsx?$/.test(name))
    .map((name) => [`${dir}/${name}`, readRepo(`${dir}/${name}`)]);
}

describe('Feature 13 FR-003 absence in the release build', () => {
  it('NOT_PROVEN (the eight specialist department-family modules, among them Counseling*, Clinical*, Library*, Transport*, Boarding*, Activities*, Ict* and SecurityOps* controllers, are still registered in the release artifact router and OpenAPI document, and the portal navigation still offers /admin/transport, /admin/activities, /admin/boarding, /library and /counselor entries; making them absent needs the LB-09 family catalogue_operation_ids and a release-profile row per family module, outside the departments module) BP-BLUEPRINT-0160-001 FR-003: the /departments operations, absent from FIRST_SCHOOL_PORTAL_V1, are absent from the release artifact router and OpenAPI document and from the portal release navigation, while the development contract keeps them', async () => {
    // Router and OpenAPI of the release artifact (release-restricted runtime).
    const artifact = await releaseArtifactUnder('production');
    const controllers = artifact.controllers.map((c) => c.name);
    expect(controllers.length).toBeGreaterThan(100);
    expect(controllers).not.toContain('DepartmentsController');
    const paths = Object.keys(artifact.openapi.paths);
    expect(paths.length).toBeGreaterThan(100);
    expect(paths.filter((p) => DEPARTMENT_PATH.test(p))).toEqual([]);

    // The committed development contract still documents them, so their
    // absence above comes from the release profile, not from a missing route.
    const committed = Object.keys(
      (
        JSON.parse(
          readRepo('backend/openapi.json'),
        ) as ReleaseArtifact['openapi']
      ).paths,
    );
    expect(committed.filter((p) => DEPARTMENT_PATH.test(p)).sort()).toEqual([
      '/api/v1/departments',
      '/api/v1/departments/bulk',
      '/api/v1/departments/{id}',
      '/api/v1/departments/{id}/stats',
    ]);

    // Navigation: the portal release profile lists /departments ABSENT, the
    // route table and the Staff screen's Departments tab are filtered by it,
    // and no navigation builder links to /departments.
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
    for (const [, source] of navigation) {
      expect(source).not.toMatch(/href:\s*["'`]\/departments["'`]/);
    }
  }, 300_000);
});
