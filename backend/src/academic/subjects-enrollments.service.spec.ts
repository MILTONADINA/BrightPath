import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { SubjectsEnrollmentsService } from './subjects-enrollments.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SubjectsEnrollmentsService', () => {
  let service: SubjectsEnrollmentsService;

  const mockPrisma = {
    students: { findFirst: jest.fn() },
    courses: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    student_course_enrollments: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };
  const dto = { studentId: 's-1', courseId: 'c-1' } as never;

  beforeEach(async () => {
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubjectsEnrollmentsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(SubjectsEnrollmentsService);
  });

  afterEach(() => jest.clearAllMocks());

  // ---- R73-14: soft-deleted student must not be enrollable ----
  it('scopes the student FK guard with deleted_at: null', async () => {
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's-1' });
    mockPrisma.courses.findFirst.mockResolvedValue({ id: 'c-1' });
    mockPrisma.student_course_enrollments.findFirst.mockResolvedValue(null);
    mockPrisma.student_course_enrollments.create.mockResolvedValue({
      id: 'enr-1',
    });

    await service.enroll('t-1', 'u-1', dto);

    expect(mockPrisma.students.findFirst).toHaveBeenCalledWith({
      where: { id: 's-1', tenant_id: 't-1', deleted_at: null },
      select: { id: true, organization_id: true },
    });
  });

  it('404s a foreign or soft-deleted student and never creates', async () => {
    // soft-deleted / foreign student -> lookup misses (deleted_at: null filter)
    mockPrisma.students.findFirst.mockResolvedValue(null);

    await expect(service.enroll('t-1', 'u-1', dto)).rejects.toThrow(
      NotFoundException,
    );

    expect(mockPrisma.courses.findFirst).not.toHaveBeenCalled();
    expect(mockPrisma.student_course_enrollments.create).not.toHaveBeenCalled();
  });

  it('rejects a same-tenant school-B student on a school-A admin row', async () => {
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'school-a' },
    ]);
    mockPrisma.students.findFirst.mockResolvedValue({
      id: 's-b',
      organization_id: 'school-b',
    });

    await expect(service.enroll('t-1', 'u-1', dto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(mockPrisma.courses.findFirst).not.toHaveBeenCalled();
    expect(mockPrisma.student_course_enrollments.create).not.toHaveBeenCalled();
  });

  // ---- R78: cross-tenant FK guard on the client-supplied courseId ----
  it('404s a foreign-tenant courseId and never creates (cross-tenant write IDOR)', async () => {
    // Student is in-tenant, but the course belongs to another tenant -> the
    // tenant-scoped courses lookup misses, so no enrollment row is stamped.
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's-1' });
    mockPrisma.courses.findFirst.mockResolvedValue(null);

    await expect(service.enroll('t-1', 'u-1', dto)).rejects.toThrow(
      NotFoundException,
    );

    expect(mockPrisma.courses.findFirst).toHaveBeenCalledWith({
      where: { id: 'c-1', tenant_id: 't-1' },
      select: { id: true },
    });
    expect(
      mockPrisma.student_course_enrollments.findFirst,
    ).not.toHaveBeenCalled();
    expect(mockPrisma.student_course_enrollments.create).not.toHaveBeenCalled();
  });

  // ---- R73-10: idempotent on (student_id + course_id + tenant_id) ----
  it('creates a fresh enrollment when none exists', async () => {
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's-1' });
    mockPrisma.courses.findFirst.mockResolvedValue({ id: 'c-1' });
    mockPrisma.student_course_enrollments.findFirst.mockResolvedValue(null);
    mockPrisma.student_course_enrollments.create.mockResolvedValue({
      id: 'enr-1',
    });

    const result = await service.enroll('t-1', 'u-1', dto);

    expect(result).toEqual({ id: 'enr-1' });
    expect(
      mockPrisma.student_course_enrollments.findFirst,
    ).toHaveBeenCalledWith({
      where: { student_id: 's-1', course_id: 'c-1', tenant_id: 't-1' },
    });
    expect(mockPrisma.student_course_enrollments.create).toHaveBeenCalledTimes(
      1,
    );
  });

  it('returns the existing active row and does NOT create a duplicate on retry', async () => {
    const existing = {
      id: 'enr-existing',
      student_id: 's-1',
      course_id: 'c-1',
      status: 'enrolled',
    };
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's-1' });
    mockPrisma.courses.findFirst.mockResolvedValue({ id: 'c-1' });
    mockPrisma.student_course_enrollments.findFirst.mockResolvedValue(existing);

    const result = await service.enroll('t-1', 'u-1', dto);

    expect(result).toBe(existing);
    expect(mockPrisma.student_course_enrollments.create).not.toHaveBeenCalled();
    expect(mockPrisma.student_course_enrollments.update).not.toHaveBeenCalled();
  });

  // ---- re-enrolling a soft-withdrawn student reactivates the row ----
  it('reactivates a withdrawn enrollment instead of silently no-opping', async () => {
    const existing = {
      id: 'enr-existing',
      student_id: 's-1',
      course_id: 'c-1',
      status: 'withdrawn',
    };
    mockPrisma.students.findFirst.mockResolvedValue({
      id: 's-1',
      organization_id: 'school-a',
    });
    mockPrisma.courses.findFirst.mockResolvedValue({ id: 'c-1' });
    mockPrisma.student_course_enrollments.findFirst.mockResolvedValue(existing);
    mockPrisma.student_course_enrollments.update.mockResolvedValue({
      ...existing,
      status: 'enrolled',
    });

    const result = await service.enroll('t-1', 'u-1', dto);

    expect(result).toEqual({ ...existing, status: 'enrolled' });
    expect(mockPrisma.student_course_enrollments.update).toHaveBeenCalledWith({
      where: {
        id: 'enr-existing',
        tenant_id: 't-1',
        students: { organization_id: 'school-a' },
      },
      data: { status: 'enrolled', updated_at: expect.any(Date) },
    });
    expect(mockPrisma.student_course_enrollments.create).not.toHaveBeenCalled();
  });
});
