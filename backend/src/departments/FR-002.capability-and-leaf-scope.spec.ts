import 'reflect-metadata';
import { ExecutionContext, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { DepartmentsController } from './departments.controller';
import { DepartmentsService } from './departments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ROLES_KEY } from '../auth/roles.decorator';
import {
  DEPARTMENT_CAPABILITY_KEY,
  DepartmentCapabilityGuard,
  type DepartmentCapabilityGrant,
  type DepartmentCapabilityGrantSource,
  type DepartmentScopedRequest,
} from './department-capability.guard';
import {
  DEPARTMENT_OPERATION_KEY,
  DepartmentReleaseProfileGuard,
} from './department-release-profile.guard';
import type { DepartmentLeafScope } from './department-scope.helper';
import type { DepartmentCapability } from '../common/capabilities/department-policy.capabilities';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Feature 13 FR-002: `/departments` authorizes by an explicit `department.*`
 * capability plus tenant and school (leaf) predicates, never by a class-level
 * role list. `HOD` is an assignment fact, not an authority (RBAC.md, O-13-3).
 *
 * The school leaf is the ADR-006 `organization_id` column; the legacy
 * `school_id` mirror is never a scope predicate (INV-CONTRACT-008).
 */

const TENANT = 'tenant-a';
const LEAF_1 = 'leaf-s1';
const LEAF_2 = 'leaf-s2';
const DEPT = '11111111-1111-4111-8111-111111111111';
const SCOPE: DepartmentLeafScope = {
  tenantId: TENANT,
  organizationIds: [LEAF_1],
  actorUserId: 'actor-1',
};

const HANDLERS = {
  create: ['department.create', 'department.manage'],
  createBulk: ['department.bulk_create', 'department.manage'],
  findAll: ['department.list', 'department.read'],
  findOne: ['department.read', 'department.read'],
  update: ['department.update', 'department.manage'],
  remove: ['department.delete', 'department.manage'],
  getStats: ['department.stats.read', 'department.read'],
} as const;

const proto = DepartmentsController.prototype as unknown as Record<
  string,
  object
>;

function contextFor(handler: object, req: object) {
  return {
    getHandler: () => handler,
    getClass: () => DepartmentsController,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

function labelledPrincipal(role: string) {
  return {
    sub: 'actor-1',
    tenant_id: TENANT,
    role,
    roles: [role, role.toLowerCase()],
    job_title: 'Head of Department',
    hod_assignments: [{ department_id: DEPT }],
  };
}

interface Call {
  model: string;
  method: string;
  args: any;
}

/**
 * A Prisma stand-in that records every call with its arguments. One department
 * row exists, at LEAF_1 in TENANT; `departments.findFirst` answers it only
 * when the where predicates that tenant, a leaf list containing LEAF_1, and the id.
 */
function recordingPrisma() {
  const calls: Call[] = [];
  const row = { id: DEPT, tenant_id: TENANT, organization_id: LEAF_1 };
  const rowMatches = (where: any) =>
    where?.id === row.id &&
    where?.tenant_id === row.tenant_id &&
    Array.isArray(where?.organization_id?.in) &&
    where.organization_id.in.includes(row.organization_id);
  const answer = (model: string, method: string, args: any) => {
    if (method === '$queryRaw') return [{ id: DEPT }];
    if (method === 'count') return 0;
    if (method === 'findMany') return [];
    if (method === 'createManyAndReturn')
      return (args.data as any[]).map((d, i) => ({
        id: `new-${i}`,
        organization_id: d.organization_id,
      }));
    if (method === 'createMany' || method === 'deleteMany') return { count: 1 };
    if (model === 'departments' && method === 'findFirst')
      return rowMatches(args?.where) ? row : null;
    return {
      id: model === 'departments' ? DEPT : `${model}-1`,
      organization_id: LEAF_1,
    };
  };
  const model = (name: string) =>
    new Proxy(
      {},
      {
        get: (_t, method: string) => async (args: unknown) => {
          calls.push({ model: name, method, args });
          return answer(name, method, args);
        },
      },
    );
  const client: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_t, name: string) => {
        if (name === 'then') return undefined;
        if (name === '$transaction')
          return async (arg: unknown) =>
            Array.isArray(arg)
              ? Promise.all(arg)
              : (arg as (tx: unknown) => unknown)(client);
        if (name === '$queryRaw')
          return async (sql: unknown) => {
            calls.push({ model: '$queryRaw', method: '$queryRaw', args: sql });
            return answer('$queryRaw', '$queryRaw', sql);
          };
        return model(name);
      },
    },
  );
  return { client, calls };
}

/** True when a departments `where` carries tenant AND a granted leaf list. */
function leafScoped(where: any, scope: DepartmentLeafScope): boolean {
  const w = Array.isArray(where?.AND) ? { ...where, ...where.AND[0] } : where;
  const leaves = w?.organization_id?.in;
  return (
    w?.tenant_id === scope.tenantId &&
    Array.isArray(leaves) &&
    leaves.length > 0 &&
    leaves.every((leaf: string) => scope.organizationIds.includes(leaf))
  );
}

function assertEveryCallScoped(calls: Call[], scope: DepartmentLeafScope) {
  expect(calls.length).toBeGreaterThan(0);
  for (const { model, method, args } of calls) {
    if (model === '$queryRaw') {
      // The FOR UPDATE lock carries the tenant as a bound value.
      expect(args.values).toEqual(
        expect.arrayContaining([DEPT, scope.tenantId]),
      );
      continue;
    }
    if (model === 'departments') {
      if (method === 'create') {
        expect(args.data.tenant_id).toBe(scope.tenantId);
        expect(scope.organizationIds).toContain(args.data.organization_id);
      } else if (method === 'createManyAndReturn') {
        for (const d of args.data) {
          expect(d.tenant_id).toBe(scope.tenantId);
          expect(scope.organizationIds).toContain(d.organization_id);
        }
      } else {
        expect(leafScoped(args.where, scope)).toBe(true);
      }
      // The legacy mirror is never the scope predicate.
      expect(args.where?.school_id).toBeUndefined();
      continue;
    }
    if (model === 'audit_logs') {
      const rows = Array.isArray(args.data) ? args.data : [args.data];
      for (const r of rows) expect(r.tenant_id).toBe(scope.tenantId);
      continue;
    }
    // Every other model is tenant-predicated and, where it hangs off a
    // department, reached only after the department passed the leaf check.
    expect(args.where?.tenant_id).toBe(scope.tenantId);
  }
}

describe('FR-002 department routes authorize by capability plus tenant and leaf', () => {
  it('BP-BLUEPRINT-0160-001 FR-002: every department handler (create, createBulk, findAll, findOne, update, remove, getStats) authorizes by its own explicit capability (a grant of any other capability is refused) plus tenant and school-leaf predicates and denies a sibling leaf, never by a role list, and an HOD assignment is a fact that grants nothing', async () => {
    // No class- or method-level role list; the guard chain ends in the
    // capability guard and every handler declares its capability.
    expect(
      Reflect.getMetadata(ROLES_KEY, DepartmentsController),
    ).toBeUndefined();
    for (const [name, [, capability]] of Object.entries(HANDLERS)) {
      expect(Reflect.getMetadata(ROLES_KEY, proto[name])).toBeUndefined();
      expect(Reflect.getMetadata(DEPARTMENT_CAPABILITY_KEY, proto[name])).toBe(
        capability,
      );
    }
    expect(Reflect.getMetadata(GUARDS_METADATA, DepartmentsController)).toEqual(
      [DepartmentReleaseProfileGuard, SupabaseGuard, DepartmentCapabilityGuard],
    );

    // HOD with a real hod_assignments row and a job title, but no grant: refused.
    const noGrant = new DepartmentCapabilityGuard(new Reflector(), {
      grantsFor: async () => [],
    });
    for (const name of Object.keys(HANDLERS)) {
      const req: Record<string, unknown> = { user: labelledPrincipal('HOD') };
      await expect(
        noGrant.canActivate(contextFor(proto[name], req)),
      ).rejects.toMatchObject({
        code: ErrorCode.DEPARTMENT_CAPABILITY_REQUIRED,
      });
      expect(req).not.toHaveProperty('departmentScope');
    }

    // The explicit capability at a leaf admits, scoped to that tenant and leaf.
    const granted = new DepartmentCapabilityGuard(new Reflector(), {
      grantsFor: async () => [
        { capability: 'department.read', organization_id: LEAF_1 },
      ],
    });
    const req: { user: object; departmentScope?: DepartmentLeafScope } = {
      user: labelledPrincipal('TEACHER'),
    };
    await expect(
      granted.canActivate(contextFor(proto.findOne, req)),
    ).resolves.toBe(true);
    expect(req.departmentScope).toEqual(SCOPE);
    // So does each handler's own declared capability, with the same scope.
    for (const [name, [, capability]] of Object.entries(HANDLERS)) {
      const own = new DepartmentCapabilityGuard(new Reflector(), {
        grantsFor: async () => [{ capability, organization_id: LEAF_1 }],
      });
      const ownReq: { user: object; departmentScope?: DepartmentLeafScope } = {
        user: labelledPrincipal('TEACHER'),
      };
      await expect(
        own.canActivate(contextFor(proto[name], ownReq)),
      ).resolves.toBe(true);
      expect(ownReq.departmentScope).toEqual(SCOPE);
    }
    // The capability is explicit: a grant of every OTHER capability at the
    // same leaf (the other department capability, a family capability, a role
    // label) admits no handler.
    const OTHER_CAPABILITIES = [
      'department.read',
      'department.manage',
      'counseling.case.read',
      'HOD',
    ];
    for (const [name, [, capability]] of Object.entries(HANDLERS)) {
      const others = OTHER_CAPABILITIES.filter((c) => c !== capability);
      expect(others.length).toBe(OTHER_CAPABILITIES.length - 1);
      const wrong = new DepartmentCapabilityGuard(new Reflector(), {
        grantsFor: async () =>
          others.map((other): DepartmentCapabilityGrant => ({
            capability: other as DepartmentCapability,
            organization_id: LEAF_1,
          })),
      });
      const wrongReq: Record<string, unknown> = {
        user: labelledPrincipal('HOD'),
      };
      await expect(
        wrong.canActivate(contextFor(proto[name], wrongReq)),
      ).rejects.toMatchObject({
        code: ErrorCode.DEPARTMENT_CAPABILITY_REQUIRED,
      });
      expect(wrongReq).not.toHaveProperty('departmentScope');
    }

    // Every handler, in scope: each of its queries predicates tenant_id and
    // the granted leaf, and each write stamps them.
    const scope = req.departmentScope!;
    const inScope: Record<
      keyof typeof HANDLERS,
      (s: DepartmentsService) => Promise<unknown>
    > = {
      create: (s) => s.create({ name: 'Science', school_id: LEAF_1 }, scope),
      createBulk: (s) =>
        s.createBulk(
          [
            { name: 'Languages', school_id: LEAF_1 },
            { name: 'Arts', school_id: LEAF_1 },
          ],
          scope,
        ),
      findAll: async (s) => {
        await s.findAll(scope, {});
        return s.findAll(scope, { schoolId: LEAF_1, name: 'Science' });
      },
      findOne: (s) => s.findOne(DEPT, scope),
      update: (s) => s.update(DEPT, { name: 'Sciences' }, scope),
      remove: (s) => s.remove(DEPT, scope),
      getStats: (s) => s.getStats(DEPT, scope),
    };
    expect(Object.keys(inScope).sort()).toEqual(Object.keys(HANDLERS).sort());
    for (const run of Object.values(inScope)) {
      const { client, calls } = recordingPrisma();
      await run(new DepartmentsService(client as never));
      assertEveryCallScoped(calls, SCOPE);
      expect(calls.some((c) => c.model === 'departments')).toBe(true);
    }

    // Every handler, at a sibling leaf of the same tenant: refused as not
    // found after only the scoped existence probe; no count, no write.
    const siblingScope: DepartmentLeafScope = {
      ...SCOPE,
      organizationIds: [LEAF_2],
    };
    const atSibling: Record<
      keyof typeof HANDLERS,
      (s: DepartmentsService) => Promise<unknown>
    > = {
      create: (s) =>
        s.create({ name: 'Science', school_id: LEAF_1 }, siblingScope),
      createBulk: (s) =>
        s.createBulk([{ name: 'Science', school_id: LEAF_1 }], siblingScope),
      findAll: (s) => s.findAll(siblingScope, { schoolId: LEAF_1 }),
      findOne: (s) => s.findOne(DEPT, siblingScope),
      update: (s) => s.update(DEPT, { name: 'Science' }, siblingScope),
      remove: (s) => s.remove(DEPT, siblingScope),
      getStats: (s) => s.getStats(DEPT, siblingScope),
    };
    expect(Object.keys(atSibling).sort()).toEqual(Object.keys(HANDLERS).sort());
    for (const run of Object.values(atSibling)) {
      const sibling = recordingPrisma();
      await expect(
        run(new DepartmentsService(sibling.client as never)),
      ).rejects.toBeInstanceOf(NotFoundException);
      for (const call of sibling.calls) {
        expect(call).toMatchObject({
          model: 'departments',
          method: 'findFirst',
        });
        expect(leafScoped(call.args.where, siblingScope)).toBe(true);
      }
    }
  });

  it('FR-002: DepartmentsController carries no class-level or method-level @Roles metadata', () => {
    expect(
      Reflect.getMetadata(ROLES_KEY, DepartmentsController),
    ).toBeUndefined();
    const names = Object.getOwnPropertyNames(
      DepartmentsController.prototype,
    ).filter((n) => n !== 'constructor');
    expect(names.sort()).toEqual(Object.keys(HANDLERS).sort());
    for (const name of names) {
      expect(Reflect.getMetadata(ROLES_KEY, proto[name])).toBeUndefined();
    }
  });

  it('FR-002: every handler carries @DepartmentRoute(operationId, capability) and the guard chain is release profile, Supabase, capability', () => {
    for (const [name, [operationId, capability]] of Object.entries(HANDLERS)) {
      expect(Reflect.getMetadata(DEPARTMENT_OPERATION_KEY, proto[name])).toBe(
        operationId,
      );
      expect(Reflect.getMetadata(DEPARTMENT_CAPABILITY_KEY, proto[name])).toBe(
        capability,
      );
      expect(Reflect.getMetadata(GUARDS_METADATA, proto[name])).toBeUndefined();
    }
    expect(Reflect.getMetadata(GUARDS_METADATA, DepartmentsController)).toEqual(
      [DepartmentReleaseProfileGuard, SupabaseGuard, DepartmentCapabilityGuard],
    );
  });

  it('FR-002: an HOD, PRINCIPAL or ADMIN label with no capability grant is refused (deny-by-default, OWNER-GRANT-001)', async () => {
    const emptySource: DepartmentCapabilityGrantSource = {
      grantsFor: jest.fn(async () => []),
    };
    // A source that hands back role labels as if they were capabilities.
    const labelSource: DepartmentCapabilityGrantSource = {
      grantsFor: jest.fn(async () =>
        ['HOD', 'PRINCIPAL', 'ADMIN', 'hod'].map(
          (label) =>
            ({
              capability: label,
              organization_id: LEAF_1,
            }) as unknown as DepartmentCapabilityGrant,
        ),
      ),
    };
    for (const guard of [
      new DepartmentCapabilityGuard(new Reflector()),
      new DepartmentCapabilityGuard(new Reflector(), emptySource),
      new DepartmentCapabilityGuard(new Reflector(), labelSource),
    ]) {
      for (const role of ['HOD', 'PRINCIPAL', 'ADMIN']) {
        for (const name of Object.keys(HANDLERS)) {
          const req: Record<string, unknown> = {
            user: labelledPrincipal(role),
            params: { id: DEPT },
          };
          await expect(
            guard.canActivate(contextFor(proto[name], req)),
          ).rejects.toMatchObject({
            code: ErrorCode.DEPARTMENT_CAPABILITY_REQUIRED,
          });
          expect(req).not.toHaveProperty('departmentScope');
        }
      }
    }
  });

  it('FR-002: a grant of the wrong capability, or at a null/blank leaf, is refused', async () => {
    const source = (grants: DepartmentCapabilityGrant[]) =>
      new DepartmentCapabilityGuard(new Reflector(), {
        grantsFor: async () => grants,
      });
    const readOnly = source([
      { capability: 'department.read', organization_id: LEAF_1 },
    ]);
    const nullLeaf = source([
      { capability: 'department.manage', organization_id: null },
      { capability: 'department.manage', organization_id: '  ' },
    ]);
    for (const guard of [readOnly, nullLeaf]) {
      const req: Record<string, unknown> = { user: labelledPrincipal('ADMIN') };
      await expect(
        guard.canActivate(contextFor(proto.update, req)),
      ).rejects.toMatchObject({
        code: ErrorCode.DEPARTMENT_CAPABILITY_REQUIRED,
      });
      expect(req).not.toHaveProperty('departmentScope');
    }
  });

  it('FR-002: a grant held at a different school leaf reaches nothing in this school', async () => {
    const guard = new DepartmentCapabilityGuard(new Reflector(), {
      grantsFor: async () => [
        { capability: 'department.read', organization_id: LEAF_2 },
        { capability: 'department.manage', organization_id: LEAF_2 },
      ],
    });
    const req: DepartmentScopedRequest = {
      user: labelledPrincipal('PRINCIPAL'),
    } as never;
    await expect(
      guard.canActivate(contextFor(proto.findOne, req)),
    ).resolves.toBe(true);
    const otherLeaf = req.departmentScope!;
    expect(otherLeaf).toEqual({
      tenantId: TENANT,
      organizationIds: [LEAF_2],
      actorUserId: 'actor-1',
    });

    const { client, calls } = recordingPrisma();
    const service = new DepartmentsService(client as never);
    await expect(service.findOne(DEPT, otherLeaf)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.getStats(DEPT, otherLeaf)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.update(DEPT, { name: 'Science' }, otherLeaf),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove(DEPT, otherLeaf)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.findAll(otherLeaf, { schoolId: LEAF_1 }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.create({ name: 'Science', school_id: LEAF_1 }, otherLeaf),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.createBulk([{ name: 'Science', school_id: LEAF_1 }], otherLeaf),
    ).rejects.toBeInstanceOf(NotFoundException);
    // Only the scoped existence probes ran; no count, no write.
    for (const call of calls) {
      expect(call).toMatchObject({ model: 'departments', method: 'findFirst' });
      expect(leafScoped(call.args.where, otherLeaf)).toBe(true);
    }
  });

  it('FR-002: every department read and write in the service and its helpers predicates tenant_id and the school leaf', async () => {
    const { client, calls } = recordingPrisma();
    const service = new DepartmentsService(client as never);
    await service.create({ name: 'Science', school_id: LEAF_1 }, SCOPE);
    await service.createBulk(
      [
        { name: 'Languages', school_id: LEAF_1 },
        { name: 'Arts', school_id: LEAF_1 },
      ],
      SCOPE,
    );
    await service.findAll(SCOPE, {});
    await service.findAll(SCOPE, { schoolId: LEAF_1, name: 'Science' });
    await service.findOne(DEPT, SCOPE);
    await service.update(DEPT, { name: 'Sciences', school_id: LEAF_1 }, SCOPE);
    await service.remove(DEPT, SCOPE);
    await service.getStats(DEPT, SCOPE);
    assertEveryCallScoped(calls, SCOPE);

    const methods = new Set(
      calls.filter((c) => c.model === 'departments').map((c) => c.method),
    );
    for (const m of [
      'create',
      'createManyAndReturn',
      'count',
      'findMany',
      'findFirst',
      'update',
      'deleteMany',
    ]) {
      expect(methods).toContain(m);
    }
    // findOne's membership include is tenant-predicated too.
    const findOne = calls.find(
      (c) => c.model === 'departments' && c.args?.include?.staff_departments,
    );
    expect(findOne?.args.include.staff_departments.where.tenant_id).toBe(
      TENANT,
    );
  });

  it('FR-002: getStats calls assertDepartmentInScope before any count, and a department in another school is not found', async () => {
    const { client, calls } = recordingPrisma();
    const service = new DepartmentsService(client as never);
    await service.getStats(DEPT, SCOPE);
    const firstCount = calls.findIndex((c) => c.method === 'count');
    const probe = calls.findIndex(
      (c) => c.model === 'departments' && c.method === 'findFirst',
    );
    expect(probe).toBe(0);
    expect(firstCount).toBeGreaterThan(probe);
    expect(leafScoped(calls[probe].args.where, SCOPE)).toBe(true);
    expect(calls[probe].args.where.id).toBe(DEPT);
    for (const c of calls.slice(1)) {
      expect(c.method).toBe('count');
      expect(c.args.where.tenant_id).toBe(TENANT);
    }

    const other = recordingPrisma();
    const otherService = new DepartmentsService(other.client as never);
    const otherSchool: DepartmentLeafScope = {
      ...SCOPE,
      organizationIds: [LEAF_2],
    };
    await expect(
      otherService.getStats(DEPT, otherSchool),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(other.calls.filter((c) => c.method === 'count')).toEqual([]);
  });
});
