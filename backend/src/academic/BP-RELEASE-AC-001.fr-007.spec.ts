// BP-RELEASE-AC-001 FR-007: assessment policy/definition operations are reachable only through
// their catalogue operation ids, and the school's written policy is data, never a default.
import { ServiceUnavailableException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ACADEMIC_CATALOGUE_OPERATIONS } from '../common/capabilities/academic-structure.capabilities';
import { ACADEMIC_CATALOGUE_OPERATION_KEY } from './academic-catalogue-operation.decorator';
import { AcademicCatalogueOperationGuard } from './academic-catalogue-operation.guard';
import { AcademicAssessmentPolicyController } from './academic-assessment-policy.controller';
import { AcademicAssessmentReadController } from './academic-assessment-read.controller';
import { AcademicStructureController } from './academic-structure.controller';
import { AcademicAssessmentAssignmentsController } from './academic-assessment-assignments.controller';
import { PublishAssessmentPolicyDto } from './dto/academic-structure.dto';
import { currentPolicyOrRefuse } from './assessment-definition-persistence.helper';

type Ctor = { prototype: Record<string, unknown> };
const CONTROLLERS: Ctor[] = [
  AcademicAssessmentPolicyController,
  AcademicAssessmentReadController,
  AcademicStructureController,
  AcademicAssessmentAssignmentsController,
] as unknown as Ctor[];

describe('BP-RELEASE-AC-001', () => {
  const ENV = process.env;
  afterEach(() => {
    process.env = ENV;
  });

  it('BP-RELEASE-AC-001 FR-007: every route is reachable only via its catalogue id (refused 503 in a deployment) and the policy is data with no invented default', async () => {
    process.env = { ...ENV, NODE_ENV: 'production' };
    const guard = new AcademicCatalogueOperationGuard(new Reflector());
    const bound: string[] = [];
    for (const controller of CONTROLLERS) {
      for (const name of Object.getOwnPropertyNames(controller.prototype)) {
        if (name === 'constructor') continue;
        const handler = controller.prototype[name] as object;
        const op = Reflect.getMetadata(
          ACADEMIC_CATALOGUE_OPERATION_KEY,
          handler,
        );
        bound.push(op);
        expect(Object.keys(ACADEMIC_CATALOGUE_OPERATIONS)).toContain(op);
        expect(() =>
          guard.canActivate({
            getHandler: () => handler,
            getClass: () => Object,
            // No ADR-007 decision on the request: refused (INV-AUTHZ-190).
            switchToHttp: () => ({ getRequest: () => ({}) }),
          } as never),
        ).toThrow(ServiceUnavailableException);
      }
    }
    expect(bound.sort()).toEqual(
      Object.keys(ACADEMIC_CATALOGUE_OPERATIONS).sort(),
    );

    // An empty publish body is invalid: no scale, weight, rounding rule or pass mark is defaulted.
    const dto = plainToInstance(PublishAssessmentPolicyDto, {});
    expect(dto).toEqual({});
    expect((await validate(dto)).length).toBeGreaterThan(0);

    // A school with no policy is refused, never given a platform default.
    const findFirst = jest.fn().mockResolvedValue(null);
    await expect(
      currentPolicyOrRefuse(
        { assessment_policy_versions: { findFirst } } as never,
        'tenant',
        'school',
      ),
    ).rejects.toMatchObject({ refusal: 'ASSESSMENT_POLICY_NOT_CONFIGURED' });
  });
});
