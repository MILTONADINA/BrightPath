import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { MaterialProgressService } from './material-progress.service';
import { PrismaService } from '../prisma/prisma.service';

describe('MaterialProgressService', () => {
  let service: MaterialProgressService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      students: { findFirst: jest.fn() },
      student_enrollments: { findMany: jest.fn() },
      student_course_enrollments: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      course_materials: { findFirst: jest.fn() },
      material_progress: { upsert: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MaterialProgressService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MaterialProgressService);
  });

  afterEach(() => jest.clearAllMocks());

  function happyPath() {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue({ id: 'stud1' });
    prisma.student_enrollments.findMany.mockResolvedValue([
      { class_sections: { class_id: 'class-a' } },
    ]);
    prisma.course_materials.findFirst.mockResolvedValue({ id: 'm1' });
    prisma.material_progress.upsert.mockResolvedValue({ id: 'mp1' });
  }

  it('upserts progress keyed on (material_id, student_id) and marks complete at 100', async () => {
    happyPath();

    const out = await service.track('m1', { progress: 100 }, 'u1');

    expect(out).toEqual({ id: 'mp1' });
    expect(prisma.course_materials.findFirst).toHaveBeenCalledTimes(1);
    expect(prisma.course_materials.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'm1',
        tenant_id: 't1',
        OR: [{ class_id: { in: ['class-a'] } }],
        visibility: { in: ['students_only', 'public'] },
      },
      select: { id: true },
    });
    const arg = prisma.material_progress.upsert.mock.calls[0][0];
    expect(arg.where).toEqual({
      material_id_student_id: { material_id: 'm1', student_id: 'stud1' },
    });
    expect(arg.create).toEqual(
      expect.objectContaining({
        tenant_id: 't1',
        material_id: 'm1',
        student_id: 'stud1',
        completed: true,
      }),
    );
    expect(String(arg.create.progress_percent)).toBe('100');
  });

  it('increments time_spent on update when provided', async () => {
    happyPath();
    await service.track('m1', { progress: 40, time_spent_seconds: 30 }, 'u1');
    const arg = prisma.material_progress.upsert.mock.calls[0][0];
    expect(arg.update.time_spent_seconds).toEqual({ increment: 30 });
    expect(arg.update.completed).toBe(false);
  });

  it('rejects progress for material outside the student enrolled class', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue({ id: 'stud1' });
    prisma.student_enrollments.findMany.mockResolvedValue([
      { class_sections: { class_id: 'class-a' } },
    ]);
    prisma.course_materials.findFirst.mockImplementation(({ where }: any) =>
      where.OR ? null : { id: 'foreign-class-material' },
    );
    prisma.material_progress.upsert.mockResolvedValue({
      id: 'foreign-progress-leak',
    });

    await expect(
      service.track('foreign-material', { progress: 10 }, 'u1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.course_materials.findFirst).toHaveBeenCalledTimes(1);
    expect(prisma.course_materials.findFirst.mock.calls[0][0].where).toEqual({
      id: 'foreign-material',
      tenant_id: 't1',
      OR: [{ class_id: { in: ['class-a'] } }],
      visibility: { in: ['students_only', 'public'] },
    });
    expect(prisma.material_progress.upsert).toHaveBeenCalledTimes(0);
  });

  it('allows progress on a course-only material for an active course enrollment', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue({ id: 'course-student-tag' });
    prisma.student_enrollments.findMany.mockResolvedValue([]);
    prisma.student_course_enrollments.findMany.mockResolvedValue([
      { course_id: 'course-progress-tag' },
    ]);
    prisma.course_materials.findFirst.mockResolvedValue({
      id: 'course-material-progress-tag',
    });
    prisma.material_progress.upsert.mockResolvedValue({ id: 'progress-tag' });

    await expect(
      service.track('course-material-progress-tag', { progress: 25 }, 'u1'),
    ).resolves.toEqual({ id: 'progress-tag' });
    expect(prisma.course_materials.findFirst.mock.calls[0][0].where.OR).toEqual(
      [{ class_id: null, course_id: { in: ['course-progress-tag'] } }],
    );
  });

  it('fails closed without a current enrolment before querying material', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue({ id: 'stud1' });
    prisma.student_enrollments.findMany.mockResolvedValue([]);

    await expect(
      service.track('unreachable-material', { progress: 10 }, 'u1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.course_materials.findFirst).toHaveBeenCalledTimes(0);
    expect(prisma.material_progress.upsert).toHaveBeenCalledTimes(0);
  });

  it('throws 404 when the caller has no student record', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue(null);

    await expect(
      service.track('m1', { progress: 10 }, 'u1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a caller with no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(
      service.track('m1', { progress: 10 }, 'u1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });
});
