import 'reflect-metadata';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DepartmentsController } from './departments.controller';
import {
  DepartmentCapabilityGuard,
  type DepartmentCapabilityGrantSource,
} from './department-capability.guard';
import {
  DepartmentFamilyOperation,
  DepartmentFamilyOperationGuard,
  assertFamilyInvocationAdmitted,
} from '../common/guards/department-family-operation.guard';
import { DEPARTMENT_FAMILY_CATALOGUE_INPUT } from '../common/graph-department-policy-policy-helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Feature 13 US-13.1: department labels and titles never grant an operation.
 * Independent test: a valid HOD principal for a real department id invokes a
 * family operation directly; the answer is 404 RELEASE.OPERATION.DISABLED or
 * a typed denial, and no row changes.
 */

const DEPT_X = '11111111-1111-4111-8111-111111111111';
const DEPT_Y = '22222222-2222-4222-8222-222222222222';

const HOD_OF_X = {
  sub: 'hod-1',
  tenant_id: 'tenant-a',
  role: 'hod',
  roles: ['hod', 'principal', 'admin'],
  job_title: 'Head of Department',
  hod_assignments: [{ department_id: DEPT_X }],
  staff_departments: [{ department_id: DEPT_X }],
  department_delegations: [{ department_id: DEPT_X, is_active: true }],
};

function contextFor(handler: object, cls: object, req: object) {
  return {
    getHandler: () => handler,
    getClass: () => cls,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

function denialOf(run: () => unknown): DomainException {
  try {
    run();
  } catch (error) {
    return error as DomainException;
  }
  throw new Error('expected a denial');
}

describe('US-13.1 department labels and titles never grant an operation', () => {
  it('US-13.1: a valid HOD principal for a real department invoking a family operation by route, job, export or SDK gets 404 RELEASE.OPERATION.DISABLED and no row changes', () => {
    const rowWrites = jest.fn();
    const guard = new DepartmentFamilyOperationGuard(new Reflector());
    for (const entry of DEPARTMENT_FAMILY_CATALOGUE_INPUT) {
      const handler = function familyHandler() {
        rowWrites(entry.catalogueOperationId);
      };
      DepartmentFamilyOperation(entry.catalogueOperationId)(handler);
      const req = {
        user: HOD_OF_X,
        params: { department_id: DEPT_X },
        body: { delegation_id: 'del-1', membership_id: 'm-1' },
      };
      const route = denialOf(() =>
        guard.canActivate(contextFor(handler, DepartmentsController, req)),
      );
      expect(route).toBeInstanceOf(DomainException);
      expect(route.getStatus()).toBe(404);
      expect(route.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
      for (const surface of ['job', 'export', 'sdk'] as const) {
        const denied = denialOf(() =>
          assertFamilyInvocationAdmitted(
            surface,
            entry.catalogueOperationId,
            ['hod', 'department.manage', 'hod_assignments'],
            HOD_OF_X.roles,
          ),
        );
        expect(denied.getStatus()).toBe(404);
        expect(denied.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
      }
    }
    expect(rowWrites).not.toHaveBeenCalled();
  });

  it('US-13.1: HOD of department X grants nothing for department Y, nor for X itself', async () => {
    const grantsFor = jest.fn(async () => []);
    const grants: DepartmentCapabilityGrantSource = { grantsFor };
    const guard = new DepartmentCapabilityGuard(new Reflector(), grants);
    const proto = DepartmentsController.prototype as unknown as Record<
      string,
      object
    >;
    for (const [handler, id] of [
      ['findOne', DEPT_Y],
      ['update', DEPT_Y],
      ['remove', DEPT_Y],
      ['getStats', DEPT_X],
    ] as const) {
      const req: Record<string, unknown> = { user: HOD_OF_X, params: { id } };
      await expect(
        guard.canActivate(
          contextFor(proto[handler], DepartmentsController, req),
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.DEPARTMENT_CAPABILITY_REQUIRED,
      });
      expect(req).not.toHaveProperty('departmentScope');
    }
    // Only the grant source was consulted, by tenant and subject.
    expect(grantsFor).toHaveBeenCalledWith('tenant-a', 'hod-1');
  });

  it('US-13.1: a department named Health, Counselling or Security does not change any family decision', () => {
    for (const name of ['Health', 'Counselling', 'Security']) {
      expect(
        Array.from(DEPARTMENT_FAMILY_CATALOGUE_INPUT).length,
      ).toBeGreaterThan(0);
      for (const entry of DEPARTMENT_FAMILY_CATALOGUE_INPUT) {
        const denied = denialOf(() =>
          assertFamilyInvocationAdmitted(
            'sdk',
            entry.catalogueOperationId,
            [],
            [name, `Head of ${name}`],
          ),
        );
        expect(denied.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
      }
    }
  });
});
