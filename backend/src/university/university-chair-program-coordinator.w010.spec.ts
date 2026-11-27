// Feature 62 anchor imports (FR-018 BP-TERTIARY-UNIT-APPOINT-001; D3).
import type { PrismaService as Prisma62 } from '../prisma/prisma.service';
import * as t62 from './university-tertiary.spec-fixture';
import { UniversityAppointmentsService as Appointments62 } from './university-appointments.service';
import { assertCurrentOffice as assertCurrentOffice62 } from './university-office-fact.helper';
import type { StaffLeafAssignmentReader as AssignmentReader62 } from './university-staff-assignment.reader';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { UniversityChairController } from './university-chair.controller';
import { UniversityChairSectionsController } from './university-chair-sections.controller';

describe('W010 program coordinator chair workflow policy', () => {
  const rolesFor = (target: object, method: string): string[] =>
    Reflect.getMetadata(ROLES_KEY, (target as any)[method]) ?? [];

  it.each([
    [UniversityChairController.prototype, 'getDeptChairStats'],
    [UniversityChairController.prototype, 'getDeptCourses'],
    [UniversityChairController.prototype, 'getDeptStaff'],
    [UniversityChairController.prototype, 'getDeptCoursesPage'],
    [UniversityChairController.prototype, 'getDeptStaffPage'],
    [UniversityChairSectionsController.prototype, 'createSection'],
    [UniversityChairSectionsController.prototype, 'updateSection'],
  ])('admits program_coordinator to %s.%s', (prototype, method) => {
    const roles = rolesFor(prototype, method as string);
    expect(roles.length).toBeGreaterThan(0);
    expect(roles).toContain(UserRole.PROGRAM_COORDINATOR);
  });

  it('preserves denial for an unrelated lecturer role', () => {
    const handlers = [
      rolesFor(UniversityChairController.prototype, 'getDeptCourses'),
      rolesFor(UniversityChairSectionsController.prototype, 'createSection'),
    ];
    expect(handlers).toHaveLength(2);
    expect(handlers.every((roles) => roles.length > 0)).toBe(true);
    expect(handlers.every((roles) => !roles.includes(UserRole.LECTURER))).toBe(
      true,
    );
  });
});

// Spec: features/feature-62-institution-model.md FR-018
// (BP-TERTIARY-UNIT-APPOINT-001), Test Coverage Map row D3.
// Written, not run (owner order 2026-11-10).
describe('BP-TERTIARY-UNIT-APPOINT-001', () => {
  const ctx = t62.tertiaryContext([t62.SCHOOL_A]);
  const UNIT_V = t62.intent(6001);
  const ASSIGNMENT = t62.intent(6002);
  const reader = (valid: boolean): AssignmentReader62 => ({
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
  const policy = {
    evaluate: jest
      .fn()
      .mockResolvedValue({
        qualified: true,
        conflictFree: true,
        policyRef: 'office-policy-v2',
      }),
  };

  it('BP-TERTIARY-UNIT-APPOINT-AC-001: An appointment is a fact that grants nothing and is rechecked', async () => {
    const prisma = t62.tertiaryPrisma();
    prisma.faculty_versions.findFirst
      .mockResolvedValueOnce({
        stable_id: t62.FACULTY,
        publication_state: 'published',
      })
      .mockResolvedValueOnce({ id: UNIT_V });
    prisma.staff.findFirst.mockResolvedValue({ id: t62.STAFF });
    prisma.academic_office_appointments.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({
          id: t62.intent(6100),
          created_at: new Date(),
          ended_at: null,
          ended_by: null,
          end_reason: null,
          ...data,
        }),
    );
    const service = new Appointments62(
      prisma as unknown as Prisma62,
      t62.allowAllGrants(),
      policy as never,
      reader(true),
    );

    // A fact bound to the exact published unit and staff-to-leaf assignment.
    const view = await service.record(ctx, {
      organization_id: t62.SCHOOL_A,
      intent_id: t62.intent(1),
      office_code: 'DEAN',
      unit_kind: 'faculty',
      unit_version_id: UNIT_V,
      staff_id: t62.STAFF,
      effective_from: '2026-12-01T00:00:00Z',
    });
    expect(prisma.academic_office_appointments.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: t62.TENANT,
        organization_id: t62.SCHOOL_A,
        faculty_version_id: UNIT_V,
        staff_assignment_id: ASSIGNMENT,
        policy_ref: 'office-policy-v2',
      }),
    });
    // ...that creates or changes no grant.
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

    // Rechecked at the protected boundary: no current fact, or a lost
    // assignment, denies even though stale grant data may remain.
    const office = {
      tenantId: t62.TENANT,
      organizationId: t62.SCHOOL_A,
      staffId: t62.STAFF,
      officeCode: 'DEAN' as const,
      unitStableId: t62.FACULTY,
    };
    const recheck = t62.tertiaryPrisma();
    await t62.expectCode(
      assertCurrentOffice62(recheck as never, reader(true), office),
      'TERTIARY.OFFICE.NOT_HELD',
    );
    recheck.academic_office_appointments.findFirst
      .mockResolvedValueOnce({
        id: t62.intent(6200),
        staff_assignment_id: ASSIGNMENT,
      })
      .mockResolvedValueOnce(null);
    await expect(
      assertCurrentOffice62(recheck as never, reader(true), office),
    ).resolves.toBe(t62.intent(6200));
    recheck.academic_office_appointments.findFirst
      .mockResolvedValueOnce({
        id: t62.intent(6200),
        staff_assignment_id: ASSIGNMENT,
      })
      .mockResolvedValueOnce(null);
    await t62.expectCode(
      assertCurrentOffice62(recheck as never, reader(false), office),
      'TERTIARY.OFFICE.NOT_HELD',
    );
    expect(
      recheck.academic_office_appointments.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: t62.TENANT,
      organization_id: t62.SCHOOL_A,
      ended_at: null,
    });
  });
});
