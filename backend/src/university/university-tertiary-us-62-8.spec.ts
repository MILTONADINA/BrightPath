// Spec: features/feature-62-institution-model.md US-62.8 scenarios
// "An appointment is a fact that grants nothing and is rechecked" (BP-TERTIARY-UNIT-APPOINT-AC-001)
// "Registration preparation never claims submission, eligibility or a licence" (BP-PROFESSIONAL-REGISTRATION-PREPARE-AC-001)
//
// The registration scenario exercises the service as it would behave once the
// profile row is admitted; production keeps it disabled (O-62-5), so the flag
// is overridden for this file only.
jest.mock(
  '../common/capabilities/institution-model-tertiary.capabilities',
  () => ({
    ...jest.requireActual(
      '../common/capabilities/institution-model-tertiary.capabilities',
    ),
    PROFESSIONAL_REGISTRATION_PREPARATION_ENABLED: true,
  }),
);

import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { UniversityAppointmentsService } from './university-appointments.service';
import { UniversityProfessionalRegistrationService } from './university-professional-registration.service';
import { assertCurrentOffice } from './university-office-fact.helper';
import { PREPARATION_ONLY_LABEL } from './dto/university-professional-registration.dto';
import {
  ACTOR,
  FACULTY,
  LEARNER,
  SCHOOL_A,
  STAFF,
  TENANT,
  allowAllGrants,
  expectCode,
  intent,
  tertiaryContext,
  tertiaryPrisma,
} from './university-tertiary.spec-fixture';

const ctx = tertiaryContext([SCHOOL_A]);

describe('US-62.8 an appointment is a fact that grants nothing and is rechecked', () => {
  it('without a separately issued grant the appointment permits no protected operation', async () => {
    const prisma = tertiaryPrisma();
    prisma.faculty_versions.findFirst
      .mockResolvedValueOnce({
        stable_id: FACULTY,
        publication_state: 'published',
      })
      .mockResolvedValueOnce({ id: intent(1) });
    prisma.staff.findFirst.mockResolvedValue({ id: STAFF });
    prisma.academic_office_appointments.create.mockImplementation(({ data }) =>
      Promise.resolve({
        id: intent(2),
        created_at: new Date(),
        ended_at: null,
        ended_by: null,
        end_reason: null,
        ...data,
      }),
    );
    const reader = {
      currentAssignment: jest
        .fn()
        .mockResolvedValue({
          id: intent(3),
          effectiveFrom: new Date(0),
          effectiveTo: null,
        }),
    };
    const policy = {
      evaluate: jest
        .fn()
        .mockResolvedValue({
          qualified: true,
          conflictFree: true,
          policyRef: 'p1',
        }),
    };
    const service = new UniversityAppointmentsService(
      prisma as unknown as PrismaService,
      allowAllGrants(),
      policy,
      reader,
    );
    const appointment = await service.record(ctx, {
      organization_id: SCHOOL_A,
      intent_id: intent(4),
      office_code: 'DEAN',
      unit_kind: 'faculty',
      unit_version_id: intent(1),
      staff_id: STAFF,
      effective_from: '2026-01-01T00:00:00Z',
    });
    expect(appointment.authority_effect).toBe('none');
    // The double has no user_roles / grant delegate: any grant write would have thrown.
    expect(prisma).not.toHaveProperty('user_roles');
  });

  it('office-dependent actions deny after the office ends while history remains', async () => {
    const prisma = tertiaryPrisma();
    const reader = {
      currentAssignment: jest
        .fn()
        .mockResolvedValue({
          id: intent(3),
          effectiveFrom: new Date(0),
          effectiveTo: null,
        }),
    };
    const request = {
      tenantId: TENANT,
      organizationId: SCHOOL_A,
      staffId: STAFF,
      officeCode: 'DEAN' as const,
      unitStableId: FACULTY,
    };
    prisma.academic_office_appointments.findFirst
      .mockResolvedValueOnce({ id: intent(2), staff_assignment_id: intent(3) })
      .mockResolvedValueOnce(null);
    await expect(
      assertCurrentOffice(prisma as never, reader, request),
    ).resolves.toBe(intent(2));
    // After the end, the `ended_at: null` predicate no longer matches the row.
    prisma.academic_office_appointments.findFirst.mockResolvedValueOnce(null);
    await expectCode(
      assertCurrentOffice(prisma as never, reader, request),
      'TERTIARY.OFFICE.NOT_HELD',
    );
    expect(
      prisma.academic_office_appointments.updateMany,
    ).not.toHaveBeenCalled();
  });
});

describe('US-62.8 registration preparation never claims submission, eligibility or a licence', () => {
  const checklist = {
    checklistVersionRef: 'chk-v1',
    items: [
      {
        itemKey: 'degree',
        label: 'Degree',
        evidenceKind: 'qualification' as const,
        requiresVerified: true,
      },
    ],
  };
  const authority = (
    preparer: unknown = { kind: 'learner', delegationRef: null },
  ) => ({
    checklist: jest.fn().mockResolvedValue(checklist),
    preparerKind: jest.fn().mockResolvedValue(preparer),
    verify: jest
      .fn()
      .mockResolvedValue({
        state: 'expired',
        sourceRef: 's',
        verifiedAt: new Date(),
        expiresAt: null,
      }),
  });
  const caseDto = {
    organization_id: SCHOOL_A,
    intent_id: intent(10),
    learner_student_id: LEARNER,
    regulator_ref: 'reg',
    jurisdiction_code: 'GH',
    route_ref: 'route',
  };

  function setup(auth = authority()) {
    const prisma = tertiaryPrisma();
    prisma.students.findFirst.mockResolvedValue({ id: LEARNER });
    prisma.registration_preparation_cases.create.mockImplementation(
      ({ data }) =>
        Promise.resolve({
          id: intent(11),
          state: 'open',
          stale_reason: null,
          stale_at: null,
          created_at: new Date(),
          ...data,
        }),
    );
    const service = new UniversityProfessionalRegistrationService(
      prisma as unknown as PrismaService,
      allowAllGrants(),
      auth,
    );
    return { prisma, service };
  }

  it('a case is bound to the exact checklist version and labelled preparation only', async () => {
    const { prisma, service } = setup();
    const view = await service.createCase(ctx, caseDto);
    expect(view).toMatchObject({
      checklist_version_ref: 'chk-v1',
      label: PREPARATION_ONLY_LABEL,
      version_no: 1,
    });
    expect(prisma.registration_checklist_items.createMany).toHaveBeenCalledWith(
      {
        data: [
          expect.objectContaining({
            case_id: intent(11),
            item_key: 'degree',
            requires_verified: true,
            tenant_id: TENANT,
            organization_id: SCHOOL_A,
          }),
        ],
      },
    );
  });

  it("another learner's case (no preparer relationship) is refused", async () => {
    const { prisma, service } = setup(authority(null));
    await expect(service.createCase(ctx, caseDto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.registration_preparation_cases.create).not.toHaveBeenCalled();
  });

  it('retry returns the same case; a stale (superseded) base is an explicit version conflict', async () => {
    const { prisma, service } = setup();
    const first = await service.createCase(ctx, caseDto);
    const stored = {
      ...prisma.registration_preparation_cases.create.mock.calls[0][0].data,
      id: intent(11),
      state: 'open',
      stale_reason: null,
    };
    prisma.registration_preparation_cases.findFirst.mockResolvedValueOnce(
      stored,
    );
    await expect(service.createCase(ctx, caseDto)).resolves.toEqual(first);

    prisma.registration_preparation_cases.findFirst
      .mockResolvedValueOnce(null) // intent replay
      .mockResolvedValueOnce({
        ...stored,
        state: 'stale',
        stale_reason: 'superseded',
      }); // base
    await expectCode(
      service.createCase(ctx, {
        ...caseDto,
        intent_id: intent(12),
        supersedes_case_id: intent(11),
      }),
      'TERTIARY.VERSION.CONFLICT',
    );
  });

  it('expired evidence stays explicit, and a correction keeps provenance and marks the case stale', async () => {
    const { prisma, service } = setup();
    const open = {
      id: intent(11),
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      learner_student_id: LEARNER,
      state: 'open',
      stale_reason: null,
    };
    prisma.registration_preparation_cases.findFirst
      .mockResolvedValueOnce({ organization_id: SCHOOL_A }) // case scope
      .mockResolvedValueOnce(open) // current case
      .mockResolvedValueOnce(null); // successor
    prisma.registration_checklist_items.findFirst.mockResolvedValue({
      id: 'i1',
    });
    prisma.registration_evidence_bindings.findFirst
      .mockResolvedValueOnce(null) // intent replay
      .mockResolvedValueOnce({ id: 'b1' }); // current head
    prisma.registration_evidence_bindings.create.mockImplementation(
      ({ data }) => Promise.resolve({ id: 'b2', ...data }),
    );
    const view = await service.bindEvidence(ctx, intent(11), {
      intent_id: intent(13),
      checklist_item_id: 'i1',
      evidence_source: 'institution_record',
      evidence_ref: 'rec-1',
      supersedes_binding_id: 'b1',
    });
    expect(view).toMatchObject({
      verification_state: 'expired',
      supersedes_id: 'b1',
    });
    expect(
      prisma.registration_preparation_cases.updateMany,
    ).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: intent(11),
        state: 'open',
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
      }),
      data: expect.objectContaining({
        state: 'stale',
        stale_reason: 'evidence_corrected',
      }),
    });
    expect(prisma.registration_evidence_bindings.update).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'registration.case.stale',
        user_id: ACTOR,
      }),
    });
  });
});
