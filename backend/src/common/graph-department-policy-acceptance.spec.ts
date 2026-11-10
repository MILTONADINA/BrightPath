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
});
