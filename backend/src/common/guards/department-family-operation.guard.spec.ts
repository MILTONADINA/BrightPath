import 'reflect-metadata';
import { Controller, ExecutionContext, Get, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  DEPARTMENT_FAMILY_OPERATION_KEY,
  DepartmentFamilyOperation,
  DepartmentFamilyOperationGuard,
  assertFamilyInvocationAdmitted,
  decideFamilyAdmission,
  familyOperationDisabled,
} from './department-family-operation.guard';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  DEPARTMENT_FAMILY_CATALOGUE_INPUT,
  type FamilyOperationEntry,
} from '../graph-department-policy-policy-helper';

/** A test-only fixture: no family route exists in the application. */
@Controller('fixture-family')
class FamilyFixture {
  @Get('tagged')
  @DepartmentFamilyOperation('BP-DEPT-COUNSEL-001:*')
  tagged() {
    return 'ran';
  }

  @Get('plain')
  plain() {
    return 'ran';
  }
}

const admitted: FamilyOperationEntry = {
  catalogueOperationId: 'counseling.case.open',
  family: 'BP-DEPT-COUNSEL-001',
  state: 'ADMITTED',
  admission: {
    actorCapability: 'counseling.case.open',
    scopePredicate: 'TENANT_AND_LEAF',
    releaseProfileRow: 'PROFILE-ROW-1',
  },
};

function ctx(handler: 'tagged' | 'plain', req: Record<string, unknown>) {
  return {
    getHandler: () => FamilyFixture.prototype[handler],
    getClass: () => FamilyFixture,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

describe('DepartmentFamilyOperationGuard (Feature 13 FR-001 / FR-004)', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('tags a handler with its catalogue operation id', () => {
    expect(
      Reflect.getMetadata(
        DEPARTMENT_FAMILY_OPERATION_KEY,
        FamilyFixture.prototype.tagged,
      ),
    ).toBe('BP-DEPT-COUNSEL-001:*');
  });

  it('passes an untagged handler untouched', () => {
    const guard = new DepartmentFamilyOperationGuard(new Reflector());
    expect(guard.canActivate(ctx('plain', {}))).toBe(true);
  });

  it('denies a tagged handler with the registered 404 RELEASE.OPERATION.DISABLED for every label holder', () => {
    const guard = new DepartmentFamilyOperationGuard(new Reflector());
    for (const user of [
      { role: 'hod' },
      { roles: ['admin', 'principal', 'hod'] },
      {},
      undefined,
    ]) {
      const req = {
        user,
        params: { department_id: 'dept-x' },
        body: { delegation_id: 'del-1', membership_id: 'm-1' },
      };
      let thrown: unknown;
      try {
        guard.canActivate(ctx('tagged', req));
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeInstanceOf(DomainException);
      expect((thrown as DomainException).getStatus()).toBe(404);
      expect((thrown as DomainException).code).toBe(
        ErrorCode.RELEASE_OPERATION_DISABLED,
      );
    }
  });

  it('answers a byte-identical body that names no operation', () => {
    const a = familyOperationDisabled().getResponse();
    const b = familyOperationDisabled().getResponse();
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a).toEqual({
      code: 'RELEASE.OPERATION.DISABLED',
      message: 'This operation is not available.',
      details: { retryable: false },
    });
  });

  it('denies every NOT_LISTED family operation on every surface', () => {
    for (const surface of ['route', 'job', 'export', 'sdk'] as const) {
      expect(
        Array.from(DEPARTMENT_FAMILY_CATALOGUE_INPUT).length,
      ).toBeGreaterThan(0);
      for (const entry of DEPARTMENT_FAMILY_CATALOGUE_INPUT) {
        expect(() =>
          assertFamilyInvocationAdmitted(
            surface,
            entry.catalogueOperationId,
            ['department.read', 'department.manage', 'hod'],
            ['HOD', 'Head of Counselling'],
          ),
        ).toThrow(DomainException);
      }
    }
  });

  it('logs the denial by surface, operation and reason only, and clamps an odd operation id', () => {
    const warn = jest.spyOn(Logger.prototype, 'warn');
    expect(() =>
      assertFamilyInvocationAdmitted('job', 'bad id\nINJECT', []),
    ).toThrow(DomainException);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(
        'surface=job operation=unrecognised reason=NOT_LISTED',
      ),
    );
  });

  it('admits only an ADMITTED operation whose mapped capability is really held', () => {
    expect(
      decideFamilyAdmission(
        'counseling.case.open',
        ['counseling.case.open'],
        [],
        [admitted],
      ),
    ).toEqual({ allowed: true });
    expect(
      decideFamilyAdmission('counseling.case.open', [], ['HOD'], [admitted]),
    ).toEqual({ allowed: false, reason: 'CAPABILITY_MISSING' });
  });

  it('reports DEPARTMENT_FACT_AS_AUTHORITY when a department fact is presented as the capability', () => {
    expect(
      decideFamilyAdmission(
        'counseling.case.open',
        ['department.manage', 'hod_assignments', 'staff_departments'],
        [],
        [admitted],
      ),
    ).toEqual({ allowed: false, reason: 'DEPARTMENT_FACT_AS_AUTHORITY' });
  });

  it('denies every invocation when a catalogue admits a family operation on a department fact', () => {
    const bound: FamilyOperationEntry = {
      ...admitted,
      admission: {
        ...admitted.admission!,
        actorCapability: 'department.manage',
      },
    };
    expect(
      decideFamilyAdmission(
        'counseling.case.open',
        ['department.manage'],
        [],
        [bound],
      ),
    ).toEqual({ allowed: false, reason: 'DEPARTMENT_FACT_AS_AUTHORITY' });
  });
});
