// FR-007 (BP-RELEASE-AC-001): every assessment policy/definition route is reachable only through
// its (proposed) catalogue operation id, and only when the active release profile admits it. In a
// deployment the signed ADR-007 manifest is the only admission term (INV-AUTHZ-190); a non-admitted operation gets
// the single disabled-operation response (503 RELEASE_AUTHORITY_UNAVAILABLE) before any domain read.
// Grants are deny by default (OWNER-GRANT-001 undecided). No platform-default scale, weight,
// rounding rule, pass mark or quorum is supplied when a school has none.
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ServiceUnavailableException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ACADEMIC_CATALOGUE_OPERATIONS,
  ACADEMIC_STRUCTURE_CAPABILITIES,
  ACADEMIC_STRUCTURE_CAPABILITY_GRANTS,
  FIRST_SCHOOL_PORTAL_V1_ADMITTED_ACADEMIC_OPERATIONS,
} from '../common/capabilities/academic-structure.capabilities';
import * as capabilities from '../common/capabilities/academic-structure.capabilities';
import { ACADEMIC_CATALOGUE_OPERATION_KEY } from './academic-catalogue-operation.decorator';
import {
  AcademicCatalogueOperationGuard,
  academicCellsAdmit,
  academicLockAdmits,
  isAcademicOperationAdmitted,
} from './academic-catalogue-operation.guard';
import * as applicability from './academic-structure-applicability';
import { AcademicAssessmentPolicyController } from './academic-assessment-policy.controller';
import { AcademicAssessmentReadController } from './academic-assessment-read.controller';
import { AcademicStructureController } from './academic-structure.controller';
import { AcademicAssessmentAssignmentsController } from './academic-assessment-assignments.controller';
import { currentPolicyOrRefuse } from './assessment-definition-persistence.helper';
import { RELEASE_AUTHORITY_ADMISSION } from '../release-authority/release-authority-gate.helper';
import { AcademicStructureRefusalException } from './academic-structure.helper';

type Ctor = { prototype: Record<string, unknown>; name: string };

const CONTROLLERS: Ctor[] = [
  AcademicAssessmentPolicyController as unknown as Ctor,
  AcademicAssessmentReadController as unknown as Ctor,
  AcademicStructureController as unknown as Ctor,
  AcademicAssessmentAssignmentsController as unknown as Ctor,
];

const EXPECTED: Record<string, string> = {
  'AcademicAssessmentPolicyController.publish':
    'academic.assessment_policy.publish',
  'AcademicAssessmentPolicyController.supersede':
    'academic.assessment_policy.supersede',
  'AcademicAssessmentPolicyController.listPolicies':
    'academic.assessment_policy.list',
  'AcademicAssessmentPolicyController.getPolicy':
    'academic.assessment_policy.get',
  'AcademicStructureController.define': 'academic.assessment_definition.define',
  'AcademicStructureController.change': 'academic.assessment_definition.change',
  'AcademicAssessmentReadController.list':
    'academic.assessment_definition.list',
  'AcademicAssessmentReadController.versions':
    'academic.assessment_definition.versions',
  'AcademicAssessmentReadController.preview':
    'academic.assessment_definition.preview',
  'AcademicAssessmentAssignmentsController.mine':
    'academic.assessment_assignment.list_mine',
  'AcademicAssessmentAssignmentsController.holders':
    'academic.assessment_assignment.list_holders',
  'AcademicAssessmentAssignmentsController.school':
    'academic.assessment_assignment.list_school',
};

function handlers(controller: Ctor): string[] {
  return Object.getOwnPropertyNames(controller.prototype).filter(
    (name) =>
      name !== 'constructor' &&
      typeof controller.prototype[name] === 'function',
  );
}

function context(handler: unknown, request: Record<string, unknown> = {}) {
  return {
    getHandler: () => handler,
    getClass: () => Object,
    switchToHttp: () => ({ getRequest: () => request }),
  } as never;
}

const DEFINE_ROUTE = '/api/v1/academic/assessments';
/** A request the ADR-007 gate admitted for `admittedRoute` (route matched: DEFINE_ROUTE). */
function admittedRequest(admittedRoute: string): Record<string, unknown> {
  return {
    method: 'POST',
    route: { path: DEFINE_ROUTE },
    [RELEASE_AUTHORITY_ADMISSION]: {
      target_key: 'test-target',
      manifest_digest: null,
      generation: 1n,
      operation_id: `backend:POST ${admittedRoute}`,
      stream_bound: null,
    },
  };
}

describe('FR-007: catalogue operation gate', () => {
  const ENV = process.env;
  afterEach(() => {
    process.env = ENV;
  });

  it('FR-007: every handler is bound to exactly its proposed catalogue operation id', () => {
    const seen: string[] = [];
    for (const controller of CONTROLLERS) {
      for (const name of handlers(controller)) {
        const op = Reflect.getMetadata(
          ACADEMIC_CATALOGUE_OPERATION_KEY,
          controller.prototype[name] as object,
        ) as string | undefined;
        expect(op).toBe(EXPECTED[`${controller.name}.${name}`]);
        seen.push(op as string);
      }
    }
    expect(new Set(seen).size).toBe(seen.length);
    expect([...seen].sort()).toEqual(
      Object.keys(ACADEMIC_CATALOGUE_OPERATIONS).sort(),
    );
  });

  it('FR-007: the gate is the first controller-level guard, ahead of authentication and roles', () => {
    for (const controller of CONTROLLERS) {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        controller,
      ) as unknown[];
      expect(guards[0]).toBe(AcademicCatalogueOperationGuard);
    }
  });

  it('FR-007 / INV-AUTHZ-190: a deployment admits no academic operation without the ADR-007 decision for its route', () => {
    for (const env of [
      { NODE_ENV: 'production' },
      { NODE_ENV: 'test', VERCEL: '1' },
      { NODE_ENV: 'test', VERCEL_ENV: 'preview' },
    ]) {
      expect(isAcademicOperationAdmitted(env)).toBe(false);
      expect(isAcademicOperationAdmitted(env, context(null))).toBe(false);
    }
  });

  it('FR-007: explicit development/test admits bound operations; no env switch admits in a deployment', () => {
    expect(isAcademicOperationAdmitted({ NODE_ENV: 'test' })).toBe(true);
    expect(
      isAcademicOperationAdmitted({
        NODE_ENV: 'production',
        ACADEMIC_OPERATIONS_ENABLED: 'true',
        RELEASE_PROFILE: 'FIRST_SCHOOL_PORTAL_V1',
      }),
    ).toBe(false);
  });

  it('INV-AUTHZ-190: in a deployment the signed manifest decides: admitted for its own route, refused for another', () => {
    const production = { NODE_ENV: 'production' };
    expect(
      isAcademicOperationAdmitted(
        production,
        context(null, admittedRequest(DEFINE_ROUTE)),
      ),
    ).toBe(true);
    expect(
      isAcademicOperationAdmitted(
        production,
        context(null, admittedRequest('/api/v1/academic/assessments/:id')),
      ),
    ).toBe(false);
    process.env = { ...ENV, NODE_ENV: 'production' };
    const guard = new AcademicCatalogueOperationGuard(new Reflector());
    const admitted = () =>
      guard.canActivate(
        context(
          AcademicStructureController.prototype.define,
          admittedRequest(DEFINE_ROUTE),
        ),
      );
    // FR-008: BP-ASSESSMENT-DEFINE-001 cells 005/006 are PENDING, so the deny-only cell term refuses.
    expect(
      academicCellsAdmit('academic.assessment_definition.define', production),
    ).toBe(false);
    expect(admitted).toThrow(ServiceUnavailableException);
    // With the row dispositioned, the reviewed LB-07-ACADEMIC code lock (empty) still refuses.
    const cells = jest
      .spyOn(applicability, 'academicRowActivatable')
      .mockReturnValue(true);
    const lock = jest.spyOn(capabilities, 'academicCodeLockAdmits');
    try {
      expect(admitted).toThrow(ServiceUnavailableException);
      expect(lock).toHaveBeenCalledWith(
        'academic.assessment_definition.define',
      );
      // Only with that lock lifted does the manifest's decision admit.
      lock.mockReturnValue(true);
      expect(admitted()).toBe(true);
    } finally {
      cells.mockRestore();
      lock.mockRestore();
    }
  });

  it('LB-07-ACADEMIC: the reviewed code lock is empty and deny-only in a release-restricted runtime', () => {
    expect(FIRST_SCHOOL_PORTAL_V1_ADMITTED_ACADEMIC_OPERATIONS.size).toBe(0);
    for (const op of Object.keys(ACADEMIC_CATALOGUE_OPERATIONS)) {
      expect(capabilities.academicCodeLockAdmits(op as never)).toBe(false);
      for (const env of [
        { NODE_ENV: 'production' },
        { NODE_ENV: 'test', VERCEL: '1' },
        { NODE_ENV: 'test', VERCEL_ENV: 'preview' },
      ])
        expect(academicLockAdmits(op as never, env)).toBe(false);
      expect(academicLockAdmits(op as never, { NODE_ENV: 'test' })).toBe(true);
    }
    expect(
      capabilities.academicCodeLockAdmits(
        'academic.assessment_policy.publish',
        new Set(['academic.assessment_policy.publish'] as const),
      ),
    ).toBe(true);
  });

  it('FR-008: the academic cell term is deny-only and applies only in a release-restricted runtime', () => {
    for (const op of Object.keys(ACADEMIC_CATALOGUE_OPERATIONS))
      expect(academicCellsAdmit(op as never, { NODE_ENV: 'production' })).toBe(
        false,
      );
    expect(
      academicCellsAdmit('academic.assessment_definition.define', {
        NODE_ENV: 'test',
      }),
    ).toBe(true);
    expect(applicability.academicRowActivatable('unknown' as never)).toBe(
      false,
    );
  });

  it('FR-007: a non-admitted operation answers the single 503 disabled-operation body', () => {
    process.env = { ...ENV, NODE_ENV: 'production' };
    const guard = new AcademicCatalogueOperationGuard(new Reflector());
    const handler = AcademicStructureController.prototype.define;
    let thrown: unknown;
    try {
      guard.canActivate(context(handler));
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(ServiceUnavailableException);
    expect((thrown as ServiceUnavailableException).getResponse()).toEqual({
      statusCode: 503,
      error: 'Service Unavailable',
      code: 'RELEASE_AUTHORITY_UNAVAILABLE',
      message:
        'This BrightPath release is not authorized to serve product traffic.',
    });
  });

  it('FR-007: an unbound handler is never admitted, even in test', () => {
    process.env = { ...ENV, NODE_ENV: 'test' };
    const guard = new AcademicCatalogueOperationGuard(new Reflector());
    expect(() => guard.canActivate(context(function unbound() {}))).toThrow(
      ServiceUnavailableException,
    );
    expect(
      guard.canActivate(context(AcademicStructureController.prototype.define)),
    ).toBe(true);
  });

  it('FR-007: capability grants are deny by default (OWNER-GRANT-001 undecided)', () => {
    expect(Array.from(ACADEMIC_STRUCTURE_CAPABILITIES).length).toBeGreaterThan(
      0,
    );
    for (const capability of ACADEMIC_STRUCTURE_CAPABILITIES) {
      expect(ACADEMIC_STRUCTURE_CAPABILITY_GRANTS[capability]).toEqual([]);
    }
    for (const capability of Object.values(ACADEMIC_CATALOGUE_OPERATIONS)) {
      expect(ACADEMIC_STRUCTURE_CAPABILITIES).toContain(capability);
    }
  });

  it('FR-007: a school with no policy gets ASSESSMENT_POLICY_NOT_CONFIGURED, never a default', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const attempt = currentPolicyOrRefuse(
      { assessment_policy_versions: { findFirst } } as never,
      'tenant',
      'school',
    );
    await expect(attempt).rejects.toBeInstanceOf(
      AcademicStructureRefusalException,
    );
    await expect(attempt).rejects.toMatchObject({
      refusal: 'ASSESSMENT_POLICY_NOT_CONFIGURED',
    });
    expect(findFirst).toHaveBeenCalledTimes(1);
  });
});
