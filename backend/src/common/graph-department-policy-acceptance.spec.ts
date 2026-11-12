import 'reflect-metadata';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { DepartmentsController } from '../departments/departments.controller';
import {
  DEPARTMENT_CAPABILITY_KEY,
  DepartmentCapabilityGrantSource,
  DepartmentCapabilityGuard,
} from '../departments/department-capability.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY } from '../auth/roles.decorator';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import {
  DEPARTMENT_FAMILY_CATALOGUE_INPUT,
  decideFamilyInvocation,
} from './graph-department-policy-policy-helper';
import {
  DepartmentFamilyOperation,
  DepartmentFamilyOperationGuard,
  assertFamilyInvocationAdmitted,
  decideFamilyAdmission,
} from './guards/department-family-operation.guard';
import {
  familyAuthorityFromDelegation,
  familyCapabilitiesForRequest,
} from '../departments/department-family-boundary.helper';
import { DepartmentReleaseProfileGuard } from '../departments/department-release-profile.guard';
import { DepartmentsModule } from '../departments/departments.module';

const HANDLERS = [
  'create',
  'createBulk',
  'findAll',
  'findOne',
  'update',
  'remove',
  'getStats',
] as const;

const FAMILY_WORDS =
  /activit|boarding|counsel|health|clinic|library|ict|transport|security/i;

function ctxFor(
  handler: string,
  user: object,
  req: Record<string, unknown> = {},
) {
  const request = { user, ...req };
  return {
    request,
    ctx: {
      getHandler: () =>
        (DepartmentsController.prototype as unknown as Record<string, unknown>)[
          handler
        ],
      getClass: () => DepartmentsController,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext,
  };
}

describe('department policy acceptance', () => {
  it('BP-BLUEPRINT-0160-AC-001: An existing department screen/table or job title cannot enable', async () => {
    // SC-003: no class-level or handler-level role list authorizes the module.
    expect(
      Reflect.getMetadata(ROLES_KEY, DepartmentsController),
    ).toBeUndefined();
    const guards: unknown[] =
      Reflect.getMetadata(GUARDS_METADATA, DepartmentsController) ?? [];
    expect(guards).toContain(DepartmentCapabilityGuard);
    expect(guards).not.toContain(RolesGuard);
    for (const h of HANDLERS) {
      const fn = (
        DepartmentsController.prototype as unknown as Record<string, object>
      )[h];
      expect(Reflect.getMetadata(ROLES_KEY, fn)).toBeUndefined();
      // Every route declares exactly one department capability.
      expect(Reflect.getMetadata(DEPARTMENT_CAPABILITY_KEY, fn)).toMatch(
        /^department\.(read|manage)$/,
      );
      // FR-003/FR-004: no route of the module names a specialist family.
      const path = String(Reflect.getMetadata(PATH_METADATA, fn) ?? '');
      expect(path).not.toMatch(FAMILY_WORDS);
    }

    // A principal holding HOD/ADMIN/PRINCIPAL labels and an hod_assignments row
    // but no grant is denied on every route; grants are deny-by-default.
    const hod = {
      sub: 'hod-1',
      tenant_id: 'tenant-a',
      roles: ['hod', 'admin', 'principal'],
      hod_assignments: [{ department_id: 'dept-x' }],
    };
    const unbound = new DepartmentCapabilityGuard(new Reflector());
    for (const h of HANDLERS) {
      const { ctx, request } = ctxFor(h, hod);
      await expect(unbound.canActivate(ctx)).rejects.toMatchObject({
        code: ErrorCode.DEPARTMENT_CAPABILITY_REQUIRED,
      });
      expect(request).not.toHaveProperty('departmentScope');
    }

    // A grant without a leaf (NULL organization) is never a wildcard.
    const nullLeaf: DepartmentCapabilityGrantSource = {
      grantsFor: async () => [
        { capability: 'department.read', organization_id: null },
        { capability: 'department.manage', organization_id: null },
      ],
    };
    const { ctx } = ctxFor('findAll', hod);
    await expect(
      new DepartmentCapabilityGuard(new Reflector(), nullLeaf).canActivate(ctx),
    ).rejects.toBeInstanceOf(DomainException);

    // Every family operation stays NOT_LISTED and direct invocation is denied.
    for (const entry of DEPARTMENT_FAMILY_CATALOGUE_INPUT) {
      expect(entry.state).toBe('NOT_LISTED');
      expect(
        decideFamilyInvocation(DEPARTMENT_FAMILY_CATALOGUE_INPUT, {
          catalogueOperationId: entry.catalogueOperationId,
          grantedCapabilities: ['department.read', 'department.manage'],
          labels: hod.roles,
        }).allowed,
      ).toBe(false);
    }
  });

  it('US-13.1: a department label holder invoking a family operation by route, job, export or SDK gets 404 RELEASE.OPERATION.DISABLED and no row changes', () => {
    const writes = jest.fn();
    // Every non-HTTP caller asserts admission before any read, queue entry,
    // schedule entry or sync entry; the write below is never reached.
    const invoke = (
      surface: 'job' | 'export' | 'sdk',
      operationId: string,
      capabilities: string[],
    ) => {
      assertFamilyInvocationAdmitted(surface, operationId, capabilities, [
        'HOD',
        'Head of Department',
      ]);
      writes(surface, operationId);
    };
    const presented = [
      'hod_assignments',
      'staff_departments',
      'department_delegations',
      'department.manage',
    ];
    for (const entry of DEPARTMENT_FAMILY_CATALOGUE_INPUT) {
      for (const surface of ['job', 'export', 'sdk'] as const) {
        let thrown: unknown;
        try {
          invoke(surface, entry.catalogueOperationId, presented);
        } catch (error) {
          thrown = error;
        }
        expect(thrown).toBeInstanceOf(DomainException);
        expect((thrown as DomainException).getStatus()).toBe(404);
        expect((thrown as DomainException).code).toBe(
          ErrorCode.RELEASE_OPERATION_DISABLED,
        );
      }
    }

    // Route surface: a tagged handler behind the family guard, called with a
    // real department id, an HOD label and delegation/membership ids.
    const handler = jest.fn();
    const routeHandler = function familyRoute() {
      handler();
    };
    // A test-only tagged handler: no family route exists in the application.
    DepartmentFamilyOperation('BP-DEPT-HEALTH-001:*')(routeHandler);
    const guard = new DepartmentFamilyOperationGuard(new Reflector());
    const request = {
      user: { sub: 'hod-1', tenant_id: 'tenant-a', roles: ['hod'] },
      params: { department_id: 'dept-x' },
      body: { delegation_id: 'del-1', membership_id: 'm-1' },
    };
    const ctx = {
      getHandler: () => routeHandler,
      getClass: () => DepartmentsController,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    expect(() => guard.canActivate(ctx)).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
    expect(handler).not.toHaveBeenCalled();
    expect(writes).not.toHaveBeenCalled();
  });

  it('FR-004: HOD of X grants nothing for Y, and expired, revoked or current delegations are never authority', () => {
    const now = new Date('2026-11-12T00:00:00Z');
    const delegations = [
      { is_active: false },
      { is_active: true, end_date: new Date('2026-11-01T00:00:00Z') },
      { is_active: true, start_date: new Date('2026-11-01T00:00:00Z') },
    ];
    for (const row of delegations) {
      const capabilities = familyAuthorityFromDelegation(row, now);
      expect(capabilities).toEqual([]);
      for (const entry of DEPARTMENT_FAMILY_CATALOGUE_INPUT) {
        expect(
          decideFamilyAdmission(entry.catalogueOperationId, [...capabilities])
            .allowed,
        ).toBe(false);
      }
    }
    // An hod_assignments row for X carried on the request is never read.
    expect(
      familyCapabilitiesForRequest({
        params: { department_id: 'dept-y' },
        body: { hod_assignment_id: 'hod-of-x' },
      }),
    ).toEqual([]);
  });

  it('FR-003: a release-restricted runtime does not register DepartmentsController; dev and test keep it', () => {
    const controllersIn = (nodeEnv: string): unknown[] => {
      const previous = process.env.NODE_ENV;
      process.env.NODE_ENV = nodeEnv;
      try {
        let controllers: unknown[] = [];
        jest.isolateModules(() => {
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          const mod = require('../departments/departments.module');
          controllers =
            Reflect.getMetadata('controllers', mod.DepartmentsModule) ?? [];
        });
        return controllers;
      } finally {
        process.env.NODE_ENV = previous;
      }
    };
    expect(controllersIn('production')).toEqual([]);
    expect(controllersIn('test')).toHaveLength(1);
    expect(controllersIn('development')).toHaveLength(1);
    // FR-004: the family admission guard is registered with the module.
    const providers: unknown[] =
      Reflect.getMetadata('providers', DepartmentsModule) ?? [];
    expect(providers).toContain(DepartmentFamilyOperationGuard);
    expect(providers).toContain(DepartmentReleaseProfileGuard);
  });

  it('FR-003: a compiled-in department handler is denied in a release-restricted runtime', () => {
    const release = new DepartmentReleaseProfileGuard(new Reflector(), {
      NODE_ENV: 'production',
    });
    for (const h of HANDLERS) {
      const { ctx } = ctxFor(h, { sub: 'admin-1', tenant_id: 'tenant-a' });
      expect(() => release.canActivate(ctx)).toThrow(
        expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
      );
    }
  });
});
