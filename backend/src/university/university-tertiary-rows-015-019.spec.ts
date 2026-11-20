// Spec: features/feature-62-institution-model.md FR-015 .. FR-019.
import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { PROFESSIONAL_REGISTRATION_PREPARATION_ENABLED } from '../common/capabilities/institution-model-tertiary.capabilities';
import {
  requireTertiaryLeaf,
  resolveTertiaryLeafIds,
} from './university-tertiary-scope.helper';
import { UniversityFacultyService } from './university-faculty.service';
import { UniversityFacultyVersionsService } from './university-faculty-versions.service';
import { UniversityDepartmentVersionsService } from './university-department-versions.service';
import { UniversityAppointmentsService } from './university-appointments.service';
import { assertCurrentOffice } from './university-office-fact.helper';
import {
  deriveVerification,
  readinessProjection,
} from './university-registration-readiness.helper';
import { PREPARATION_ONLY_LABEL } from './dto/university-professional-registration.dto';
import { NoRegistrationPreparationAuthority } from './university-tertiary-ports';
import type { StaffLeafAssignmentReader } from './university-staff-assignment.reader';
import {
  ACTOR,
  DEPARTMENT,
  FACULTY,
  GROUP_ROOT,
  LEARNER,
  SCHOOL_A,
  SCHOOL_B,
  STAFF,
  TENANT,
  allowAllGrants,
  expectCode,
  facultyVersionRow,
  intent,
  tertiaryContext,
  tertiaryPrisma,
} from './university-tertiary.spec-fixture';

const ctx = tertiaryContext([SCHOOL_A]);

describe('feature 62 tertiary rows FR-015 to FR-019', () => {
  it('BP-BLUEPRINT-0502-001 FR-015: the right tenant with another school or resource is denied and every read carries tenant, leaf and resource', async () => {
    const prisma = tertiaryPrisma();
    await expect(
      requireTertiaryLeaf(prisma as never, ctx, SCHOOL_B, 'faculty.write'),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      requireTertiaryLeaf(
        prisma as never,
        tertiaryContext([GROUP_ROOT]),
        GROUP_ROOT,
        'faculty.write',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      await resolveTertiaryLeafIds(prisma as never, ctx, 'faculty.read'),
    ).toEqual([SCHOOL_A]);
    const service = new UniversityFacultyService(
      prisma as unknown as PrismaService,
    );
    await expect(service.getFacultyById(ctx, FACULTY)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.faculties.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: FACULTY,
          tenant_id: TENANT,
          organization_id: { in: [SCHOOL_A] },
        },
      }),
    );
    // A school-B-only caller never reaches a school-A-scoped resource id either.
    await expect(
      service.getFacultyById(tertiaryContext([SCHOOL_B]), FACULTY),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.faculties.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          id: FACULTY,
          tenant_id: TENANT,
          organization_id: { in: [SCHOOL_B] },
        },
      }),
    );
  });

  it('BP-TERTIARY-FACULTY-VERSION-001 FR-016: a faculty draft stays inside its leaf, links to its exact base, and a stale base is a version conflict with no write', async () => {
    const prisma = tertiaryPrisma();
    prisma.faculties.findFirst.mockResolvedValue({
      id: FACULTY,
      organization_id: SCHOOL_A,
    });
    prisma.faculty_versions.create.mockImplementation(({ data }) =>
      Promise.resolve(
        facultyVersionRow({ ...data, id: intent(9100 + data.version_no) }),
      ),
    );
    const service = new UniversityFacultyVersionsService(
      prisma as unknown as PrismaService,
      allowAllGrants(),
    );
    const body = (o = {}) => ({
      intent_id: intent(1),
      faculty_name: 'Faculty of Arts',
      faculty_code: 'art',
      ...o,
    });
    const first = await service.createDraft(ctx, FACULTY, body());
    expect(first).toMatchObject({
      version_no: 1,
      publication_state: 'draft',
      authority_effect: 'none',
    });
    expect(prisma.faculty_versions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        stable_id: FACULTY,
        supersedes_id: null,
      }),
    });
    prisma.faculty_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: intent(9102), version_no: 2 });
    await expectCode(
      service.createDraft(
        ctx,
        FACULTY,
        body({ intent_id: intent(2), base_version_id: intent(9101) }),
      ),
      'TERTIARY.VERSION.CONFLICT',
    );
    expect(prisma.faculty_versions.create).toHaveBeenCalledTimes(1);
    // A rename never rewrites the legacy faculty row or grants the dean anything.
    expect(prisma.faculties.update).not.toHaveBeenCalled();
    expect(
      prisma.faculty_versions.create.mock.calls[0][0].data,
    ).not.toHaveProperty('dean_id');
  });

  it('BP-TERTIARY-DEPARTMENT-VERSION-001 FR-017: a parented model refuses a missing or cross-school faculty parent and a flat model refuses nesting, all before commit', async () => {
    const prisma = tertiaryPrisma();
    prisma.academic_departments.findFirst.mockResolvedValue({
      id: DEPARTMENT,
      faculties: { organization_id: SCHOOL_A },
    });
    const rule = (r: unknown) => ({
      currentRule: jest.fn().mockResolvedValue(r),
    });
    const parented = {
      model: 'parented',
      allowDepartmentNesting: true,
      ruleRef: 'p3',
    };
    const flat = {
      model: 'flat',
      allowDepartmentNesting: false,
      ruleRef: 'f1',
    };
    const body = (o = {}) => ({
      intent_id: intent(1),
      department_name: 'Physics',
      department_code: 'PHY',
      ...o,
    });
    const p = new UniversityDepartmentVersionsService(
      prisma as unknown as PrismaService,
      allowAllGrants(),
      rule(parented) as never,
    );
    await expectCode(
      p.createDraft(ctx, DEPARTMENT, body()),
      'TERTIARY.STRUCTURE.INVALID',
    );
    await expect(
      p.createDraft(
        ctx,
        DEPARTMENT,
        body({ faculty_version_id: intent(7001) }),
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        details: { reason: 'cross_school_parent' },
      }),
    });
    const f = new UniversityDepartmentVersionsService(
      prisma as unknown as PrismaService,
      allowAllGrants(),
      rule(flat) as never,
    );
    await expect(
      f.createDraft(
        ctx,
        DEPARTMENT,
        body({ parent_department_version_id: intent(7002) }),
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        details: { reason: 'nesting_not_allowed' },
      }),
    });
    expect(prisma.department_versions.create).not.toHaveBeenCalled();
    expect(prisma.academic_departments.update).not.toHaveBeenCalled();
  });

  it('BP-TERTIARY-UNIT-APPOINT-001 FR-018: an appointment changes no grant and the office recheck denies once the office or its assignment is gone', async () => {
    const UNIT_V = intent(6001);
    const reader = (valid: boolean): StaffLeafAssignmentReader => ({
      currentAssignment: jest.fn().mockResolvedValue(
        valid
          ? {
              id: intent(6002),
              effectiveFrom: new Date('2026-01-01'),
              effectiveTo: null,
            }
          : null,
      ),
    });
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
    const policy = {
      evaluate: jest.fn().mockResolvedValue({
        qualified: true,
        conflictFree: true,
        policyRef: 'pol',
      }),
    };
    const service = new UniversityAppointmentsService(
      prisma as unknown as PrismaService,
      allowAllGrants(),
      policy as never,
      reader(true),
    );
    const view = await service.record(ctx, {
      organization_id: SCHOOL_A,
      intent_id: intent(1),
      office_code: 'DEAN' as const,
      unit_kind: 'faculty',
      unit_version_id: UNIT_V,
      staff_id: STAFF,
      effective_from: '2026-12-01T00:00:00Z',
    });
    expect(view.authority_effect).toBe('none');
    const data =
      prisma.academic_office_appointments.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      unit_stable_id: FACULTY,
      staff_assignment_id: intent(6002),
    });
    expect(
      Object.keys(data).filter((k) => /grant|role|permission/i.test(k)),
    ).toEqual([]);

    const request = {
      tenantId: TENANT,
      organizationId: SCHOOL_A,
      staffId: STAFF,
      officeCode: 'DEAN' as const,
      unitStableId: FACULTY,
    };
    prisma.academic_office_appointments.findFirst
      .mockResolvedValueOnce({
        id: intent(6200),
        staff_assignment_id: intent(6002),
      })
      .mockResolvedValueOnce(null);
    await expect(
      assertCurrentOffice(prisma as never, reader(true), request),
    ).resolves.toBe(intent(6200));
    // Stale grant data is irrelevant: once the assignment lapses the office is not held.
    prisma.academic_office_appointments.findFirst
      .mockResolvedValueOnce({
        id: intent(6200),
        staff_assignment_id: intent(6002),
      })
      .mockResolvedValueOnce(null);
    await expectCode(
      assertCurrentOffice(prisma as never, reader(false), request),
      'TERTIARY.OFFICE.NOT_HELD',
    );
    // No appointment row at all: not held.
    prisma.academic_office_appointments.findFirst.mockResolvedValue(null);
    await expectCode(
      assertCurrentOffice(prisma as never, reader(true), request),
      'TERTIARY.OFFICE.NOT_HELD',
    );
  });

  it('BP-PROFESSIONAL-REGISTRATION-PREPARE-001 FR-019: uploads and elapsed dates never verify, non-verified states never satisfy, and the result is only a labelled preparation readiness', async () => {
    expect(PROFESSIONAL_REGISTRATION_PREPARATION_ENABLED).toBe(false);
    const NOW = new Date('2026-11-12T10:00:00Z');
    const scope = {
      tenantId: TENANT,
      organizationId: SCHOOL_A,
      actorId: ACTOR,
      operation: 'registration_preparation.write' as const,
    };
    const verifier = {
      ...new NoRegistrationPreparationAuthority(),
      verify: jest.fn().mockResolvedValue({
        state: 'verified',
        sourceRef: 's',
        verifiedAt: NOW,
        expiresAt: null,
      }),
    };
    for (const source of ['uploaded_document', 'placement_dates']) {
      expect(
        (
          await deriveVerification(
            verifier as never,
            scope,
            LEARNER,
            source,
            'r',
            NOW,
          )
        ).state,
      ).toBe('unverified');
    }
    expect(verifier.verify).not.toHaveBeenCalled();

    const row = {
      id: intent(5001),
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      stable_id: intent(5002),
      version_no: 1,
      supersedes_id: null,
      learner_student_id: LEARNER,
      prepared_by: ACTOR,
      preparer_kind: 'learner',
      delegation_ref: null,
      regulator_ref: 'reg-x',
      jurisdiction_code: 'GH',
      route_ref: 'r1',
      checklist_version_ref: 'c4',
      state: 'open',
      stale_reason: null,
      stale_at: null,
      intent_id: intent(1),
      intent_digest: 'd',
      created_at: NOW,
    };
    const items = [
      {
        id: 'i1',
        item_key: 'degree',
        item_label: 'Degree',
        requires_verified: true,
        sort_order: 0,
      },
    ];
    const checklist = { checklistVersionRef: 'c4', items: [] };
    const bind = (state: string) => [
      {
        id: 'b1',
        checklist_item_id: 'i1',
        verification_state: state,
        expires_at: null,
        supersedes_id: null,
      },
    ];
    for (const state of ['pending', 'expired', 'disputed', 'unverified']) {
      expect(
        readinessProjection(row as never, items, bind(state), checklist, NOW),
      ).toMatchObject({
        preparation_ready: false,
        submitted_to_regulator: false,
      });
    }
    const ready = readinessProjection(
      row as never,
      items,
      bind('verified'),
      checklist,
      NOW,
    );
    expect(ready).toMatchObject({
      label: PREPARATION_ONLY_LABEL,
      preparation_ready: true,
      submitted_to_regulator: false,
    });
    expect(
      Object.keys(ready).filter((k) => /licen|eligib|registered/i.test(k)),
    ).toEqual([]);
    // A corrected case keeps provenance and marks readiness stale.
    expect(
      readinessProjection(
        { ...row, state: 'stale', stale_reason: 'evidence_corrected' } as never,
        items,
        bind('verified'),
        checklist,
        NOW,
      ),
    ).toMatchObject({ stale: true, preparation_ready: false });
  });
});
