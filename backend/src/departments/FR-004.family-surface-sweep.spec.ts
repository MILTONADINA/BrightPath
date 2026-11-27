import 'reflect-metadata';
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative, resolve } from 'path';
import { DepartmentsService } from './departments.service';
import type { DepartmentLeafScope } from './department-scope.helper';
import { LIVE_CASCADE_CHILDREN } from '../academic/live-cascade-children.helper';
import { CASCADE_DESCENDANTS } from '../backup/backup-restore-guard.helper';
import {
  assertFamilyInvocationAdmitted,
  type FamilyInvocationSurface,
} from '../common/guards/department-family-operation.guard';
import { ErrorCode } from '../common/errors/error-codes';
import {
  DEPARTMENT_FAMILY_CATALOGUE_INPUT,
  type FamilyOperationEntry,
} from '../common/graph-department-policy-policy-helper';

/**
 * Feature 13 FR-004 (BP-BLUEPRINT-0160-001): department-family tables, jobs,
 * exports and SDK operations are not reachable through department ids,
 * `department_delegations` rows or `staff_departments` memberships.
 *
 * The sweep covers the whole backend: the family modules that own the family
 * tables, every job, export and service source (no source reads a family
 * table together with a department fact), the family tables themselves (no
 * department relation in the schema), the SDK operations (the OpenAPI document
 * the TypeScript and Dart clients are generated from carries no department
 * input on a family operation) and the departments module at runtime. Every
 * read stays inside backend/ (INV-VERIFY-097).
 */

const BACKEND_ROOT = resolve(__dirname, '..', '..');
const SRC_ROOT = join(BACKEND_ROOT, 'src');

/** Prisma models owned by the eight specialist families of BLUEPRINT.md 5. */
const FAMILY_MODEL =
  /\b(counseling_\w+|clinic_\w+|clinical_\w+|medical_records|student_medical_records|library_\w+|transport_\w+|route_stops|driver_vehicle_assignments|fuel_logs|boarding_\w+|dormitor\w*|hostel_\w+|exeat_requests|mess_bills|activity_\w+|extra_curricular_activities|club_memberships|student_clubs|sports_\w+|house_points|student_house_assignments|security_visitor_\w+|security_round\w*|security_incident\w*|security_entry_procedures|visitor_log\w*|ict_\w+|welfare_records)\b/;
const FAMILY_MODEL_ALL = new RegExp(FAMILY_MODEL.source, 'g');

/** The department facts FR-004 names, as columns, tables and inputs. */
const DEPARTMENT_FACT =
  /\b(department_delegations|staff_departments|hod_assignments|head_of_department_id|department_id|departmentId|department_delegation_id|staff_department_id|hod_assignment_id)\b/;

/** A Prisma read of the departments table itself (a lookup by department id). */
const DEPARTMENT_MODEL_ACCESS = /\.departments\b/;

/** Backend directories of the family modules (activities .. ICT). */
const FAMILY_MODULE_DIRS = [
  'activities',
  'boarding',
  'clinic-visits',
  'clinical-billing',
  'clinical-effects',
  'clinical-emergency',
  'clinical-encounters',
  'clinical-medication',
  'clinical-referrals',
  'clinical-screening',
  'counseling',
  'health',
  'library',
  'transport',
  'security',
  'security-ops',
  'it-support',
];

/** OpenAPI path prefixes of the family operations (the SDK surface). */
const FAMILY_PATH =
  /^\/api\/v1\/(activities|boarding|clinic-visits|clinical|counseling|students\/counseling|health-profile|library|transport|security\/visitors|security-ops|it-support)(\/|$)/;

/** Table-name catalogues: they list tables as strings, never read rows. */
const TABLE_CATALOGUES = [
  'academic/live-cascade-children.helper.ts',
  'backup/backup-restore-guard.helper.ts',
];

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.ts$/.test(name) && !/\.(spec|test)\.ts$/.test(name) ? [path] : [];
  });
}

type Json = Record<string, unknown>;

/** Every property and parameter name an operation accepts, refs resolved. */
function inputNames(operation: Json, components: Json): string[] {
  const names = new Set<string>();
  const seen = new Set<string>();
  const walk = (node: unknown): void => {
    if (!node || typeof node !== 'object') return;
    const obj = node as Json;
    const ref = obj.$ref;
    if (typeof ref === 'string') {
      if (seen.has(ref)) return;
      seen.add(ref);
      const name = ref.split('/').pop() as string;
      walk((components.schemas as Json | undefined)?.[name]);
      return;
    }
    const props = obj.properties;
    if (props && typeof props === 'object') {
      for (const [key, value] of Object.entries(props as Json)) {
        names.add(key);
        walk(value);
      }
    }
    for (const key of ['items', 'allOf', 'oneOf', 'anyOf', 'schema']) {
      const child = obj[key];
      if (Array.isArray(child)) child.forEach(walk);
      else walk(child);
    }
  };
  for (const param of (operation.parameters as Json[] | undefined) ?? []) {
    if (typeof param.name === 'string') names.add(param.name);
    walk(param);
  }
  const body = (operation.requestBody as Json | undefined)?.content as
    Json | undefined;
  for (const media of Object.values(body ?? {})) walk(media);
  return [...names];
}

describe('Feature 13 FR-004 department facts never reach a family surface', () => {
  it('BP-BLUEPRINT-0160-001 FR-004: no department-family table, job, export or SDK operation is reachable through a department id, a department_delegations row or a staff_departments membership', async () => {
    const all = sources(SRC_ROOT);
    const text = new Map(all.map((p) => [p, readFileSync(p, 'utf8')]));

    // 1. The family modules (routes, services, jobs, exports) read no
    //    department fact at all.
    const familySources = all.filter((p) =>
      FAMILY_MODULE_DIRS.some((d) => p.startsWith(join(SRC_ROOT, d) + '/')),
    );
    expect(familySources.length).toBeGreaterThan(200);
    for (const dir of FAMILY_MODULE_DIRS) {
      expect(
        familySources.some((p) => p.startsWith(join(SRC_ROOT, dir) + '/')),
      ).toBe(true);
    }
    const familyReaders = familySources
      .filter((p) => {
        const s = text.get(p)!;
        return DEPARTMENT_FACT.test(s) || DEPARTMENT_MODEL_ACCESS.test(s);
      })
      .map((p) => relative(SRC_ROOT, p));
    expect(familyReaders).toEqual([]);

    // 2. No source anywhere (job processor, export, service, helper) names a
    //    family table together with a department fact, except the two table
    //    catalogues, where the family tables and the department facts hang
    //    off different parents.
    const crossing = all
      .filter((p) => {
        const s = text.get(p)!;
        return FAMILY_MODEL.test(s) && DEPARTMENT_FACT.test(s);
      })
      .map((p) => relative(SRC_ROOT, p))
      .sort();
    expect(crossing).toEqual([...TABLE_CATALOGUES].sort());
    const deptChildren = LIVE_CASCADE_CHILDREN.departments.map((c) => c.table);
    expect(deptChildren.sort()).toEqual([
      'department_delegations',
      'hod_assignments',
      'staff_departments',
    ]);
    expect([...CASCADE_DESCENDANTS.departments].sort()).toEqual(deptChildren);
    for (const children of Object.values(LIVE_CASCADE_CHILDREN)) {
      for (const child of children) {
        if (FAMILY_MODEL.test(child.table)) {
          expect(child.fkColumn).not.toMatch(DEPARTMENT_FACT);
        }
      }
    }

    // 3. The family tables carry no department relation in the schema.
    const schema = readFileSync(
      join(BACKEND_ROOT, 'prisma', 'schema.prisma'),
      'utf8',
    );
    const models = schema.split(/^model /m).slice(1);
    const familyModels = models.filter((m) =>
      FAMILY_MODEL.test(m.split(/\s/)[0]),
    );
    expect(familyModels.length).toBeGreaterThan(100);
    for (const model of familyModels) {
      const body = model.slice(0, model.indexOf('\n}'));
      expect([body.split(/\s/)[0], DEPARTMENT_FACT.test(body)]).toEqual([
        body.split(/\s/)[0],
        false,
      ]);
      expect(body).not.toMatch(
        /\s(departments|staff_departments)(\[\])?\??\s+@relation/,
      );
    }

    // 4. SDK operations: no family operation of the OpenAPI document the
    //    generated clients project accepts a department input.
    const openapi = JSON.parse(
      readFileSync(join(BACKEND_ROOT, 'openapi.json'), 'utf8'),
    ) as { paths: Record<string, Json>; components: Json };
    const familyOps = Object.entries(openapi.paths)
      .filter(([path]) => FAMILY_PATH.test(path))
      .flatMap(([path, item]) =>
        Object.entries(item)
          .filter(([method]) =>
            ['get', 'post', 'put', 'patch', 'delete'].includes(method),
          )
          .map(([method, op]) => ({ path, method, op: op as Json })),
      );
    expect(familyOps.length).toBeGreaterThan(100);
    const departmentInputs = familyOps
      .filter(({ op }) =>
        inputNames(op, openapi.components).some((n) => DEPARTMENT_FACT.test(n)),
      )
      .map(({ method, path }) => `${method.toUpperCase()} ${path}`);
    expect(departmentInputs).toEqual([]);

    // 5. Runtime: department operations touch no family table, and a family
    //    operation that is admitted on its real capability stays denied on
    //    every surface when the caller presents department facts instead.
    const touched: string[] = [];
    const client: Record<string, unknown> = new Proxy(
      {},
      {
        get: (_t, name: string) => {
          if (name === 'then') return undefined;
          if (name === '$transaction')
            return async (fn: (tx: unknown) => unknown) => fn(client);
          if (name === '$queryRaw') return async () => [{ id: 'd' }];
          return new Proxy(
            {},
            {
              get: (_m, method: string) => async () => {
                touched.push(name);
                if (method === 'count') return 0;
                if (method === 'findMany') return [];
                return { id: 'd', organization_id: 'leaf-s1' };
              },
            },
          );
        },
      },
    );
    const scope: DepartmentLeafScope = {
      tenantId: 'tenant-a',
      organizationIds: ['leaf-s1'],
      actorUserId: 'hod-1',
    };
    const service = new DepartmentsService(client as never);
    await service.findOne('d', scope);
    await service.getStats('d', scope);
    await service.remove('d', scope);
    expect(touched.length).toBeGreaterThan(0);
    expect(touched.filter((m) => FAMILY_MODEL.test(m))).toEqual([]);

    const admitted: FamilyOperationEntry = {
      catalogueOperationId: 'counseling.case.read',
      family: DEPARTMENT_FAMILY_CATALOGUE_INPUT[0].family,
      state: 'ADMITTED',
      admission: {
        actorCapability: 'counseling.case.read',
        scopePredicate: 'TENANT_AND_LEAF',
        releaseProfileRow: 'ROW-FIXTURE-1',
      },
    };
    const surfaces: FamilyInvocationSurface[] = [
      'route',
      'job',
      'export',
      'sdk',
    ];
    for (const surface of surfaces) {
      for (const fact of ['d', 'department_delegations', 'staff_departments']) {
        expect(() =>
          assertFamilyInvocationAdmitted(
            surface,
            admitted.catalogueOperationId,
            [fact],
            [],
            [admitted],
          ),
        ).toThrow(
          expect.objectContaining({
            code: ErrorCode.RELEASE_OPERATION_DISABLED,
          }),
        );
      }
      expect(() =>
        assertFamilyInvocationAdmitted(
          surface,
          admitted.catalogueOperationId,
          ['counseling.case.read'],
          [],
          [admitted],
        ),
      ).not.toThrow();
    }
    // The regex itself is not vacuous: it sees the family tables it guards.
    expect(schema.match(FAMILY_MODEL_ALL)?.length).toBeGreaterThan(100);
  });
});
