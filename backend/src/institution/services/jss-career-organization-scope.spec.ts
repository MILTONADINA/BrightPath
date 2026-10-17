import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { ActorRoleRow } from '../../common/organization-scope.helper';
import { InstitutionJssCareerController } from '../institution-jss-career.controller';
import { JssAssessmentsService } from './jss-assessments.service';

describe('[r123-000411-eb8464b0bf7e] career-interest organization scope', () => {
  const tenantId = '10000000-0000-4000-8000-000000000001';
  const actorId = '20000000-0000-4000-8000-000000000001';
  const organizationA = '30000000-0000-4000-8000-000000000001';
  const organizationB = '30000000-0000-4000-8000-000000000002';
  const studentA = '40000000-0000-4000-8000-000000000001';
  const studentB = '40000000-0000-4000-8000-000000000002';
  const otherStudentB = '40000000-0000-4000-8000-000000000003';
  const teacherA: ActorRoleRow[] = [
    { role: 'teacher', organization_id: organizationA },
  ];
  const studentRoleB: ActorRoleRow[] = [
    { role: 'student', organization_id: organizationB },
  ];

  const prisma = {
    profiles: { findUnique: jest.fn() },
    students: { findFirst: jest.fn() },
    guardians: { findFirst: jest.fn() },
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
  };

  let service: JssAssessmentsService;

  const sqlText = (value: unknown) =>
    (value as { strings: readonly string[] }).strings.join(' ');
  const sqlValues = (value: unknown) =>
    (value as { values: readonly unknown[] }).values;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({
      id: actorId,
      tenant_id: tenantId,
    });
    prisma.students.findFirst.mockResolvedValue({
      id: studentA,
      organization_id: organizationA,
      profile_id: null,
    });
    prisma.guardians.findFirst.mockResolvedValue(null);
    prisma.$queryRaw.mockResolvedValue([]);
    prisma.$executeRaw.mockResolvedValue(1);
    service = new JssAssessmentsService(prisma as never);
  });

  it('threads the exact route-authorizing role rows through both controller paths', () => {
    const jss = {
      getCareerInterests: jest.fn(),
      recordCareerInterest: jest.fn(),
    };
    const controller = new InstitutionJssCareerController(jss as never);
    const request = {
      user: { sub: actorId, tenant_id: tenantId },
      authorizedRoles: ['teacher'],
      authorizedRoleRows: teacherA,
    };
    const data = { student_id: studentA, interest: 'Engineering' };

    controller.getCareerInterests(request as never, studentA);
    controller.recordCareerInterest(request as never, data);

    expect(jss.getCareerInterests).toHaveBeenCalledWith(
      actorId,
      studentA,
      teacherA,
    );
    expect(jss.recordCareerInterest).toHaveBeenCalledWith(
      actorId,
      data,
      teacherA,
    );
  });

  it('denies a school-A teacher reading an explicit school-B student', async () => {
    prisma.students.findFirst.mockResolvedValue({
      id: studentB,
      organization_id: organizationB,
      profile_id: null,
    });

    await expect(
      service.getCareerInterests(actorId, studentB, teacherA),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('denies a school-A teacher writing an explicit school-B student', async () => {
    prisma.students.findFirst.mockResolvedValue({
      id: studentB,
      organization_id: organizationB,
      profile_id: null,
    });

    await expect(
      service.recordCareerInterest(
        actorId,
        { student_id: studentB, interest: 'Engineering' },
        teacherA,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('restricts an omitted-student staff list to staff-authorized schools', async () => {
    await service.getCareerInterests(actorId, undefined, teacherA);

    const query = prisma.$queryRaw.mock.calls[0][0];
    expect(sqlText(query)).toContain('JOIN students s');
    expect(sqlText(query)).toContain('s.organization_id IN');
    expect(sqlValues(query)).toContain(organizationA);
    expect(sqlValues(query)).not.toContain(organizationB);
  });

  it('allows an own-school teacher read and retains the organization predicate', async () => {
    prisma.students.findFirst.mockResolvedValue({
      id: studentA,
      organization_id: organizationA,
      profile_id: null,
    });
    prisma.$queryRaw.mockResolvedValue([{ id: 'interest-1' }]);

    await expect(
      service.getCareerInterests(actorId, studentA, teacherA),
    ).resolves.toEqual([{ id: 'interest-1' }]);
    const query = prisma.$queryRaw.mock.calls[0][0];
    expect(sqlText(query)).toContain('s.organization_id IN');
    expect(sqlValues(query)).toContain(organizationA);
  });

  it('guards both halves of an own-school raw update/insert', async () => {
    prisma.$executeRaw.mockResolvedValueOnce(0).mockResolvedValueOnce(1);

    await expect(
      service.recordCareerInterest(
        actorId,
        { student_id: studentA, interest: 'Engineering' },
        teacherA,
      ),
    ).resolves.toEqual({ success: true });

    expect(prisma.$executeRaw).toHaveBeenCalledTimes(2);
    for (const [statement] of prisma.$executeRaw.mock.calls) {
      expect(sqlText(statement)).toContain('EXISTS');
      expect(sqlText(statement)).toContain('s.organization_id IN');
      expect(sqlValues(statement)).toContain(organizationA);
    }
  });

  it('resolves an omitted student id from the caller profile before writing', async () => {
    prisma.students.findFirst
      .mockResolvedValueOnce({ id: studentB })
      .mockResolvedValueOnce({
        id: studentB,
        organization_id: organizationB,
        profile_id: actorId,
      });

    await service.recordCareerInterest(
      actorId,
      { interest: 'Medicine' },
      studentRoleB,
    );

    expect(prisma.students.findFirst).toHaveBeenNthCalledWith(1, {
      where: { profile_id: actorId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    const statement = prisma.$executeRaw.mock.calls[0][0];
    expect(sqlValues(statement)).toContain(studentB);
    expect(sqlValues(statement)).not.toContain(actorId);
  });

  it('does not let STUDENT@B donate B to TEACHER@A in a mixed-role account', async () => {
    const mixedRows = [...teacherA, ...studentRoleB];
    prisma.students.findFirst.mockResolvedValueOnce({
      id: otherStudentB,
      organization_id: organizationB,
      profile_id: 'someone-else',
    });

    await expect(
      service.getCareerInterests(actorId, otherStudentB, mixedRows),
    ).rejects.toBeInstanceOf(NotFoundException);

    prisma.students.findFirst.mockResolvedValueOnce({
      id: studentB,
      organization_id: organizationB,
      profile_id: actorId,
    });
    await expect(
      service.getCareerInterests(actorId, studentB, mixedRows),
    ).resolves.toEqual([]);
  });

  it('requires parent linkage when a staff role from another school bypassed the guard', async () => {
    const mixedRows: ActorRoleRow[] = [
      ...teacherA,
      { role: 'parent', organization_id: organizationB },
    ];
    prisma.students.findFirst.mockResolvedValue({
      id: studentB,
      organization_id: organizationB,
      profile_id: null,
    });
    prisma.guardians.findFirst.mockResolvedValue(null);

    await expect(
      service.getCareerInterests(actorId, studentB, mixedRows),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.guardians.findFirst).toHaveBeenCalledWith({
      where: {
        user_id: actorId,
        tenant_id: tenantId,
        student_guardians: {
          some: { student_id: studentB, tenant_id: tenantId },
        },
      },
      select: { id: true },
    });
  });

  it('fails closed if route-authorizing rows are absent', async () => {
    await expect(
      service.getCareerInterests(actorId, undefined, undefined),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});
