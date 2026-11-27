// Spec: features/feature-62-institution-model.md FR-018 (BP-TERTIARY-UNIT-APPOINT-001).
import type { PrismaService } from '../prisma/prisma.service';
import { UniversityAppointmentsService } from './university-appointments.service';
import { assertCurrentOffice } from './university-office-fact.helper';
import { NoAcademicOfficePolicy } from './university-tertiary-ports';
import type { StaffLeafAssignmentReader } from './university-staff-assignment.reader';
import {
  ACTOR,
  FACULTY,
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
const UNIT_V = intent(6001);
const ASSIGNMENT = intent(6002);

const assignments = (valid: boolean): StaffLeafAssignmentReader => ({
  currentAssignment: jest
    .fn()
    .mockResolvedValue(
      valid
        ? {
            id: ASSIGNMENT,
            effectiveFrom: new Date('2026-01-01'),
            effectiveTo: null,
          }
        : null,
    ),
});
const qualifiedPolicy = {
  evaluate: jest
    .fn()
    .mockResolvedValue({
      qualified: true,
      conflictFree: true,
      policyRef: 'office-policy-v2',
    }),
};

const dto = (overrides = {}) => ({
  organization_id: SCHOOL_A,
  intent_id: intent(1),
  office_code: 'DEAN' as const,
  unit_kind: 'faculty' as const,
  unit_version_id: UNIT_V,
  staff_id: STAFF,
  effective_from: '2026-12-01T00:00:00Z',
  ...overrides,
});

function setup(policy = qualifiedPolicy as never, reader = assignments(true)) {
  const prisma = tertiaryPrisma();
  prisma.faculty_versions.findFirst
    .mockResolvedValueOnce({
      stable_id: FACULTY,
      publication_state: 'published',
    })
    .mockResolvedValueOnce({ id: UNIT_V });
  prisma.staff.findFirst.mockResolvedValue({ id: STAFF });
  prisma.academic_office_appointments.create.mockImplementation(({ data }) =>
    Promise.resolve({
      id: intent(6100),
      created_at: new Date(),
      ended_at: null,
      ended_by: null,
      end_reason: null,
      ...data,
    }),
  );
  const service = new UniversityAppointmentsService(
    prisma as unknown as PrismaService,
    allowAllGrants(),
    policy,
    reader,
  );
  return { prisma, service };
}

describe('FR-018 academic-office appointments are facts bound to a unit and an assignment', () => {
  it('records one effective-dated fact bound to the exact published unit and assignment, changing no grant', async () => {
    const { prisma, service } = setup();
    const view = await service.record(ctx, dto());
    expect(prisma.academic_office_appointments.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        office_code: 'DEAN',
        unit_kind: 'faculty',
        unit_stable_id: FACULTY,
        faculty_version_id: UNIT_V,
        department_version_id: null,
        staff_assignment_id: ASSIGNMENT,
        policy_ref: 'office-policy-v2',
        version_no: 1,
      }),
    });
    const data =
      prisma.academic_office_appointments.create.mock.calls[0][0].data;
    expect(
      Object.keys(data).filter((k) =>
        /grant|role|permission|capabilit/i.test(k),
      ),
    ).toEqual([]);
    expect(view.authority_effect).toBe('none');
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'appointment.recorded',
        changes: expect.objectContaining({ grants_changed: 0 }),
      }),
    });
  });

  it('a missing or failing qualification policy answers 422 TERTIARY.OFFICE.QUALIFICATION_MISSING', async () => {
    const { prisma, service } = setup(new NoAcademicOfficePolicy() as never);
    await expectCode(
      service.record(ctx, dto()),
      'TERTIARY.OFFICE.QUALIFICATION_MISSING',
    );
    expect(prisma.academic_office_appointments.create).not.toHaveBeenCalled();
  });

  it('no valid staff-to-leaf assignment (absent, expired, or table missing) refuses', async () => {
    const { prisma, service } = setup(
      qualifiedPolicy as never,
      assignments(false),
    );
    await expectCode(
      service.record(ctx, dto()),
      'TERTIARY.OFFICE.ASSIGNMENT_INVALID',
    );
    expect(prisma.academic_office_appointments.create).not.toHaveBeenCalled();
  });

  it('a unit version that is not the current published one refuses', async () => {
    const prisma = tertiaryPrisma();
    prisma.faculty_versions.findFirst
      .mockResolvedValueOnce({ stable_id: FACULTY, publication_state: 'draft' })
      .mockResolvedValueOnce(null);
    const service = new UniversityAppointmentsService(
      prisma as unknown as PrismaService,
      allowAllGrants(),
      qualifiedPolicy as never,
      assignments(true),
    );
    await expect(service.record(ctx, dto())).rejects.toMatchObject({
      response: expect.objectContaining({
        details: { reason: 'unit_not_current' },
      }),
    });
  });

  it('a second holder without naming the current appointment is an office conflict; a stale replacement is a version conflict', async () => {
    const { prisma, service } = setup();
    prisma.academic_office_appointments.findMany.mockResolvedValue([
      {
        id: intent(6200),
        stable_id: intent(6300),
        version_no: 1,
        supersedes_id: null,
      },
    ]);
    await expectCode(service.record(ctx, dto()), 'TERTIARY.OFFICE.CONFLICT');

    const second = setup();
    second.prisma.academic_office_appointments.findMany.mockResolvedValue([
      {
        id: intent(6200),
        stable_id: intent(6300),
        version_no: 1,
        supersedes_id: null,
      },
      {
        id: intent(6201),
        stable_id: intent(6300),
        version_no: 2,
        supersedes_id: intent(6200),
      },
    ]);
    await expectCode(
      second.service.record(
        ctx,
        dto({ supersedes_appointment_id: intent(6200) }),
      ),
      'TERTIARY.VERSION.CONFLICT',
    );
  });

  it('the office recheck denies once the office ended, expired, was superseded or lost its assignment', async () => {
    const prisma = tertiaryPrisma();
    const request = {
      tenantId: TENANT,
      organizationId: SCHOOL_A,
      staffId: STAFF,
      officeCode: 'DEAN' as const,
      unitStableId: FACULTY,
    };
    await expectCode(
      assertCurrentOffice(prisma as never, assignments(true), request),
      'TERTIARY.OFFICE.NOT_HELD',
    );

    prisma.academic_office_appointments.findFirst
      .mockResolvedValueOnce({
        id: intent(6200),
        staff_assignment_id: ASSIGNMENT,
      })
      .mockResolvedValueOnce(null);
    await expect(
      assertCurrentOffice(prisma as never, assignments(true), request),
    ).resolves.toBe(intent(6200));

    prisma.academic_office_appointments.findFirst
      .mockResolvedValueOnce({
        id: intent(6200),
        staff_assignment_id: ASSIGNMENT,
      })
      .mockResolvedValueOnce(null);
    await expectCode(
      assertCurrentOffice(prisma as never, assignments(false), request),
      'TERTIARY.OFFICE.NOT_HELD',
    );

    const where =
      prisma.academic_office_appointments.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      ended_at: null,
    });
  });

  it('ending an appointment is a single audited transition that changes no grant', async () => {
    const prisma = tertiaryPrisma();
    prisma.academic_office_appointments.findFirst.mockResolvedValue({
      organization_id: SCHOOL_A,
    });
    prisma.academic_office_appointments.findFirstOrThrow.mockResolvedValue({
      id: intent(6200),
      organization_id: SCHOOL_A,
      stable_id: intent(6300),
      version_no: 1,
      supersedes_id: null,
      office_code: 'DEAN',
      unit_kind: 'faculty',
      unit_stable_id: FACULTY,
      faculty_version_id: UNIT_V,
      department_version_id: null,
      staff_id: STAFF,
      policy_ref: 'p',
      effective_from: new Date(),
      effective_to: null,
      ended_at: new Date(),
      ended_by: ACTOR,
      end_reason: 'term ended',
      created_at: new Date(),
    });
    const service = new UniversityAppointmentsService(
      prisma as unknown as PrismaService,
      allowAllGrants(),
      qualifiedPolicy as never,
      assignments(true),
    );
    await service.end(ctx, intent(6200), {
      intent_id: intent(9),
      end_reason: 'term ended',
    });
    expect(prisma.academic_office_appointments.updateMany).toHaveBeenCalledWith(
      {
        where: {
          id: intent(6200),
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          ended_at: null,
        },
        data: expect.objectContaining({
          ended_by: ACTOR,
          end_reason: 'term ended',
        }),
      },
    );
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'appointment.ended' }),
    });
  });
});
