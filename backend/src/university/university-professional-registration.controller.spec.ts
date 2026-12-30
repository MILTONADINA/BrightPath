// Spec: features/feature-62-institution-model.md FR-019
// (BP-PROFESSIONAL-REGISTRATION-PREPARE-001), Test Coverage Map row D4, and
// decision O-62-5. Written, not run (owner order 2026-11-10).
import { BadRequestException } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { PrismaService } from '../prisma/prisma.service';
import { UniversityProfessionalRegistrationController } from './university-professional-registration.controller';
import { UniversityProfessionalRegistrationService } from './university-professional-registration.service';
import {
  InstitutionModelRegistrationCaseCreateDto,
  InstitutionModelRegistrationEvidenceDto,
  PREPARATION_ONLY_LABEL,
} from './dto/university-professional-registration.dto';
import { NoRegistrationPreparationAuthority } from './university-tertiary-ports';
import {
  ACTOR,
  LEARNER,
  SCHOOL_A,
  TENANT,
  allowAllGrants,
  expectCode,
  intent,
  tertiaryPrisma,
} from './university-tertiary.spec-fixture';

const request = {
  user: { tenant_id: TENANT, sub: ACTOR },
  authorizedRoleRows: [{ role: 'admin', organization_id: SCHOOL_A }],
} as never;

function harness() {
  const prisma = tertiaryPrisma();
  const service = new UniversityProfessionalRegistrationService(
    prisma as unknown as PrismaService,
    allowAllGrants(),
    new NoRegistrationPreparationAuthority(),
  );
  return {
    prisma,
    controller: new UniversityProfessionalRegistrationController(service),
  };
}

const caseBody = {
  organization_id: SCHOOL_A,
  intent_id: intent(1),
  learner_student_id: LEARNER,
  regulator_ref: 'regulator-x',
  jurisdiction_code: 'GH',
  route_ref: 'route-1',
};

describe('BP-PROFESSIONAL-REGISTRATION-PREPARE-001', () => {
  it('BP-PROFESSIONAL-REGISTRATION-PREPARE-AC-001: Registration preparation never claims submission, eligibility or a licence', async () => {
    // The surface exposes preparation only: create, bind evidence, readiness.
    // No route submits to a regulator, decides eligibility or issues a licence.
    const proto =
      UniversityProfessionalRegistrationController.prototype as unknown as Record<
        string,
        unknown
      >;
    const handlers = Object.getOwnPropertyNames(proto).filter(
      (name) => name !== 'constructor',
    );
    expect(handlers.sort()).toEqual([
      'bindEvidence',
      'createCase',
      'readiness',
    ]);
    for (const name of handlers) {
      const path = String(
        Reflect.getMetadata(PATH_METADATA, proto[name]) ?? '',
      );
      expect(path).not.toMatch(/submit|eligib|licen|register(?!ation)/i);
    }
    expect(Reflect.getMetadata(METHOD_METADATA, proto.readiness)).toBe(0); // GET

    // Mutations require an Idempotency-Key before the service is reached.
    const { prisma, controller } = harness();
    expect(() => controller.createCase(request, undefined, caseBody)).toThrow(
      BadRequestException,
    );
    expect(() =>
      controller.bindEvidence(request, undefined, intent(5001), {
        intent_id: intent(2),
        checklist_item_id: intent(3),
        evidence_source: 'uploaded_document',
        evidence_ref: 'file-1',
      }),
    ).toThrow(BadRequestException);

    // O-62-5: with a key, every route answers the disabled refusal first and
    // touches no learner, case or leaf.
    await expectCode(
      controller.createCase(request, 'idem-key-prep-1', caseBody),
      'RELEASE.OPERATION.DISABLED',
    );
    await expectCode(
      controller.readiness(request, intent(5001)),
      'RELEASE.OPERATION.DISABLED',
    );
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
    expect(prisma.registration_preparation_cases.create).not.toHaveBeenCalled();
    expect(prisma.organizations.findMany).not.toHaveBeenCalled();

    // The client cannot assert verification, readiness, eligibility or a licence.
    const evidenceErrors = await validate(
      plainToInstance(InstitutionModelRegistrationEvidenceDto, {
        intent_id: intent(2),
        checklist_item_id: intent(3),
        evidence_source: 'uploaded_document',
        evidence_ref: 'certificate.pdf',
        verification_state: 'verified',
        licence_number: 'L-1',
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(evidenceErrors.map((e) => e.property).sort()).toEqual([
      'licence_number',
      'verification_state',
    ]);
    const caseErrors = await validate(
      plainToInstance(InstitutionModelRegistrationCaseCreateDto, {
        ...caseBody,
        preparation_ready: true,
        submitted_to_regulator: true,
        eligibility: 'eligible',
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(caseErrors.map((e) => e.property).sort()).toEqual([
      'eligibility',
      'preparation_ready',
      'submitted_to_regulator',
    ]);

    // The response label states plainly that this is not a registration.
    expect(PREPARATION_ONLY_LABEL).toBe(
      'Preparation only - this is not a registration or a licence',
    );
  });
});
