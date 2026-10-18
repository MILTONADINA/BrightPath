/**
 * INV-AUTHZ-034 — the shipped release module registry is true, and the
 * validator that says so can say no.
 *
 * The first block checks the REAL registry against the real catalogue, routes,
 * role table and portal API source. The second proves the validator rejects
 * each way an entry can lie, by mutating a copy of a real entry; without it a
 * validator that accepted everything would still leave the first block green.
 */
import { describe, expect, it } from 'vitest';
import { capabilityOwnersForRoute } from '@/hooks/useCapabilities/capability-route-policy';
import { RELEASE_MODULES, RELEASE_SHELL_ROUTES, type ReleaseModule } from '@/lib/release/release-modules';
import { adminRoutes } from '@/routes/admin.routes';
import { sharedRoutes } from '@/routes/shared.routes';
import { platformRoutes } from '@/routes/platform.routes';
import { teacherRoutes } from '@/routes/teacher.routes';
import { financeRoutes } from '@/routes/finance.routes';
import {
  bindingMatchesCall,
  collectRoutePaths,
  loadCatalogue,
  parseCatalogueSource,
  portalApiCalls,
  validateReleaseModules,
  type RegistryContext,
} from '../../helpers/release-modules-validation';
import { RELEASE_MODULE_EVIDENCE } from './release-modules.evidence';

const catalogue = loadCatalogue();
const routePaths = collectRoutePaths([
  ...adminRoutes,
  ...sharedRoutes,
  ...platformRoutes,
  ...teacherRoutes,
  ...financeRoutes,
]);
const context: RegistryContext = {
  catalogue,
  evidence: RELEASE_MODULE_EVIDENCE,
  routePaths,
  shellRoutes: RELEASE_SHELL_ROUTES,
  roleOwners: capabilityOwnersForRoute,
};

describe('the shipped release module registry', () => {
  it('is not empty, so the checks below are not vacuous', () => {
    expect(RELEASE_MODULES.length).toBeGreaterThanOrEqual(4);
    expect(catalogue.operations.size).toBeGreaterThan(1500);
    expect(routePaths.length).toBeGreaterThan(100);
  });

  it('is valid against the catalogue, the portal routes, the role table and its API evidence', () => {
    expect(validateReleaseModules(RELEASE_MODULES, context)).toEqual([]);
  });

  it('has evidence for exactly the declared modules', () => {
    expect(Object.keys(RELEASE_MODULE_EVIDENCE).sort()).toEqual(
      RELEASE_MODULES.map((module) => module.id).sort(),
    );
  });

  it('keeps the shell routes operation-free static pages', () => {
    expect(RELEASE_SHELL_ROUTES).toEqual(['/help', '/terms', '/privacy']);
  });
});

describe('validateReleaseModules can say no', () => {
  const real = RELEASE_MODULES.find((module) => module.id === 'subject-catalogue') as ReleaseModule;
  const check = (modules: ReleaseModule[], overrides: Partial<RegistryContext> = {}) =>
    validateReleaseModules(modules, { ...context, ...overrides });

  it('accepts the unmodified entry', () => {
    expect(check([real])).toEqual([]);
  });

  it('rejects an empty operation list', () => {
    expect(check([{ ...real, operations: [] }])).toContain(
      'module "subject-catalogue" declares no operations, which would admit it under every profile',
    );
  });

  it('rejects an operation the catalogue does not know', () => {
    expect(check([{ ...real, operations: ['http.NoSuchController.nothing'] }])).toContain(
      'module "subject-catalogue" operation http.NoSuchController.nothing is not in the catalogue',
    );
  });

  it('rejects a non-HTTP operation', () => {
    const cron = [...catalogue.operations.values()].find((entry) => entry.kind === 'SCHEDULE');
    expect(cron).toBeDefined();
    const problems = check([{ ...real, operations: [(cron as { id: string }).id] }]);
    expect(problems.some((p) => p.includes('is not an HTTP route'))).toBe(true);
  });

  it('rejects an operation the cited evidence does not call', () => {
    expect(check([{ ...real, operations: ['http.ClassesController.findAll'] }])).toContain(
      'module "subject-catalogue" operation http.ClassesController.findAll is not called by its evidence files',
    );
  });

  it('rejects a write the evidence never reads, even when the path is called with another verb', () => {
    // The evidence calls GET /academic/subjects only; POST is a different operation.
    expect(check([{ ...real, operations: ['http.SubjectsAdminController.create'] }])).toContain(
      'module "subject-catalogue" operation http.SubjectsAdminController.create is not called by its evidence files',
    );
  });

  it('rejects a module with no evidence', () => {
    expect(check([real], { evidence: {} })).toContain('module "subject-catalogue" has no evidence files');
  });

  it('rejects a retired operation', () => {
    const retired = new Set([real.operations[0]]);
    expect(check([real], { catalogue: { ...catalogue, retired } })).toContain(
      `module "subject-catalogue" operation ${real.operations[0]} is retired`,
    );
  });

  it('rejects a duplicate module id and a route owned twice', () => {
    const problems = check([real, { ...real }]);
    expect(problems).toContain('module "subject-catalogue" is declared twice');
    expect(problems).toContain('module "subject-catalogue" route /admin/subjects is already owned by subject-catalogue');
  });

  it.each(['admin/subjects', '/admin/subjects/', '/admin//subjects', '/Admin/Subjects', '/admin/*', '/admin/:id', '/admin/subjects?x=1'])(
    'rejects the malformed route %s',
    (route) => {
      expect(check([{ ...real, routes: [route] }]).some((p) => p.includes('is not a plain lower-case prefix'))).toBe(true);
    },
  );

  it('rejects a route that matches no portal route', () => {
    expect(check([{ ...real, routes: ['/admin/subjects-that-do-not-exist'] }])).toContain(
      'module "subject-catalogue" route /admin/subjects-that-do-not-exist matches no portal route',
    );
  });

  it('rejects a real portal route that no role owns, because no user could ever reach it', () => {
    // /admin/audit-logs is routed but absent from every role's capability list.
    expect(capabilityOwnersForRoute('/admin/audit-logs')).toEqual([]);
    expect(check([{ ...real, routes: ['/admin/audit-logs'] }])).toContain(
      'module "subject-catalogue" route /admin/audit-logs is owned by no role, so no user can reach it',
    );
  });

  it('rejects a module that tries to gate a shell route', () => {
    const problems = check([{ ...real, routes: ['/help'] }], { routePaths: [...routePaths, '/help'] });
    expect(problems).toContain('module "subject-catalogue" route /help is a shell route and cannot be gated');
  });

  it('rejects a module with no route and a non-kebab-case id', () => {
    const problems = check([{ ...real, id: 'Subject_Catalogue', routes: [] }], {
      evidence: { Subject_Catalogue: ['lib/api/subject-pages.ts'] },
    });
    expect(problems).toContain('module "Subject_Catalogue" id is not kebab-case');
    expect(problems).toContain('module "Subject_Catalogue" owns no route');
  });
});

describe('the evidence readers', () => {
  it('reads the catalogue payload and rejects a source without one', () => {
    expect(() => parseCatalogueSource('export const x = 1;')).toThrow(/no String\.raw payload/);
    const parsed = parseCatalogueSource(
      'export const S = String.raw`{"entries":[{"id":"http.A.b","kind":"HTTP_ROUTE","auth":"USER_SESSION","bindings":[["GET","/api/v1/a/:id"]]}],"retired":["http.Old.gone"]}`;',
    );
    expect(parsed.operations.get('http.A.b')?.auth).toBe('USER_SESSION');
    expect(parsed.retired.has('http.Old.gone')).toBe(true);
  });

  it('reads backendApi calls with generics, template literals and queries', () => {
    const calls = portalApiCalls(['hooks/useGradeLevels.ts', 'hooks/useAttendance.ts']);
    expect(calls).toContainEqual({ method: 'GET', segments: ['academic', 'grade-levels'] });
    expect(calls).toContainEqual({ method: 'GET', segments: ['academic', 'grade-levels', '*'] });
    // `/attendance/records?${params.toString()}`: the query string is not part of the path
    expect(calls).toContainEqual({ method: 'GET', segments: ['attendance', 'records'] });
  });

  it('matches a binding only on verb and path', () => {
    const call = { method: 'GET', segments: ['academic', 'grade-levels', '*'] };
    expect(bindingMatchesCall(['GET', '/api/v1/academic/grade-levels/:id'], call)).toBe(true);
    expect(bindingMatchesCall(['POST', '/api/v1/academic/grade-levels/:id'], call)).toBe(false);
    expect(bindingMatchesCall(['GET', '/api/v1/academic/grade-levels'], call)).toBe(false);
    expect(bindingMatchesCall(['GET', '/api/v1/academic/terms/:id'], call)).toBe(false);
  });

  it('joins nested route paths to their parents', () => {
    expect(
      collectRoutePaths([
        { path: '/a', children: [{ index: true }, { path: 'b', children: [{ path: ':id' }] }] },
        { path: '/c' },
      ]),
    ).toEqual(['/a', '/a', '/a/b', '/a/b/:id', '/c']);
  });
});
