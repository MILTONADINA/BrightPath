import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { InstitutionPrimaryHomeworkService } from './institution-primary-homework.service';
import { PrismaService } from '../../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('InstitutionPrimaryHomeworkService', () => {
  let service: InstitutionPrimaryHomeworkService;
  let prisma: {
    tenants: { findUnique: jest.Mock };
    profiles: { findUnique: jest.Mock };
    lms_assignments: { findMany: jest.Mock; create: jest.Mock };
    classes: { findFirst: jest.Mock };
    subjects: { findFirst: jest.Mock };
    kcpe_prep_modules: { findMany: jest.Mock };
  };

  const past = new Date(Date.now() - 86_400_000);
  const future = new Date(Date.now() + 86_400_000);

  beforeEach(async () => {
    prisma = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
      },
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      lms_assignments: {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
      },
      classes: { findFirst: jest.fn().mockResolvedValue({ id: 'c1' }) },
      subjects: { findFirst: jest.fn().mockResolvedValue({ id: 's1' }) },
      // The caller: tenant-wide staff, so every school predicate is empty.
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'principal', organization_id: null }]),
      },
      kcpe_prep_modules: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InstitutionPrimaryHomeworkService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(InstitutionPrimaryHomeworkService);
  });

  afterEach(() => jest.clearAllMocks());

  // ---- listHomework ----------------------------------------------------
  it('listHomework returns [] without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.listHomework(U)).toEqual([]);
    expect(prisma.lms_assignments.findMany).not.toHaveBeenCalled();
  });

  it('listHomework maps rows and derives active/closed status', async () => {
    prisma.lms_assignments.findMany.mockResolvedValueOnce([
      {
        id: 'a1',
        tenant_id: T,
        class_id: 'c1',
        subject_id: 's1',
        title: 'Open',
        description: 'd',
        due_date: future,
        max_score: 20,
        created_by: 'teacher-1',
        created_at: past,
        updated_at: past,
      },
      {
        id: 'a2',
        tenant_id: T,
        class_id: 'c1',
        subject_id: 's1',
        title: 'Overdue',
        description: null,
        due_date: past,
        max_score: null,
        created_by: 'teacher-1',
        created_at: past,
        updated_at: past,
      },
    ]);
    const res = await service.listHomework(U, 'c1');
    expect(prisma.lms_assignments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, class_id: 'c1' },
        take: 1000,
      }),
    );
    expect(res[0]).toMatchObject({
      id: 'a1',
      status: 'active',
      max_points: 20,
      assigned_by: 'teacher-1',
      assigned_date: past,
    });
    expect(res[1]).toMatchObject({ status: 'closed', max_points: null });
  });

  it('INV-TRUTH-004 filters homework status before applying the row cap', async () => {
    const row = (id: string, due_date: Date) => ({
      id,
      tenant_id: T,
      class_id: null,
      subject_id: null,
      title: 't',
      description: null,
      due_date,
      max_score: null,
      created_by: 'x',
      created_at: past,
      updated_at: past,
    });
    prisma.lms_assignments.findMany.mockImplementationOnce(async (args) =>
      args.where.due_date?.lt
        ? [row('closed-after-active-page', past)]
        : Array.from({ length: 1000 }, (_, index) =>
            row(`active-${index}`, future),
          ),
    );
    const res = await service.listHomework(U, undefined, 'closed');
    expect(res).toHaveLength(1);
    expect(res[0].id).toBe('closed-after-active-page');
    expect(
      prisma.lms_assignments.findMany.mock.calls[0][0].where.due_date.lt,
    ).toBeInstanceOf(Date);
  });

  // ---- createHomework --------------------------------------------------
  it('createHomework throws without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.createHomework(U, {
        class_id: 'c1',
        subject_id: 's1',
        title: 't',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('createHomework 404s when class is not in tenant', async () => {
    prisma.classes.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.createHomework(U, {
        class_id: 'c1',
        subject_id: 's1',
        title: 't',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.lms_assignments.create).not.toHaveBeenCalled();
  });

  it('createHomework 404s when subject is not in tenant', async () => {
    prisma.subjects.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.createHomework(U, {
        class_id: 'c1',
        subject_id: 's1',
        title: 't',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('createHomework persists mapped columns and returns the view', async () => {
    prisma.lms_assignments.create.mockResolvedValueOnce({
      id: 'new-1',
      tenant_id: T,
      class_id: 'c1',
      subject_id: 's1',
      title: 'Read',
      description: 'chapter 3',
      due_date: future,
      max_score: 50,
      created_by: U,
      created_at: past,
      updated_at: past,
    });
    const res = await service.createHomework(U, {
      class_id: 'c1',
      subject_id: 's1',
      title: 'Read',
      description: 'chapter 3',
      due_date: future.toISOString(),
      max_points: 50,
      estimated_minutes: 30,
      status: 'active',
      assigned_by: 'ignored',
    });
    const createArg = prisma.lms_assignments.create.mock.calls[0][0];
    expect(createArg.data).toMatchObject({
      tenant_id: T,
      class_id: 'c1',
      subject_id: 's1',
      title: 'Read',
      description: 'chapter 3',
      max_score: 50,
      created_by: U,
    });
    expect(createArg.data.due_date).toBeInstanceOf(Date);
    expect(res).toMatchObject({
      id: 'new-1',
      status: 'active',
      max_points: 50,
    });
  });

  it('interprets offset-less homework due time in the tenant timezone', async () => {
    prisma.tenants.findUnique.mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
    prisma.lms_assignments.create.mockResolvedValueOnce({
      id: 'new-2',
      tenant_id: T,
      class_id: 'c1',
      subject_id: 's1',
      title: 'Read',
      description: null,
      due_date: new Date('2026-09-01T14:00:00.000Z'),
      max_score: null,
      created_by: U,
      created_at: past,
      updated_at: past,
    });

    await service.createHomework(U, {
      class_id: 'c1',
      subject_id: 's1',
      title: 'Read',
      due_date: '2026-09-01T17:00',
    });

    expect(
      prisma.lms_assignments.create.mock.calls[0][0].data.due_date,
    ).toEqual(new Date('2026-09-01T14:00:00.000Z'));
  });

  it('createHomework defaults description to empty and due_date to null', async () => {
    prisma.lms_assignments.create.mockResolvedValueOnce({
      id: 'n',
      tenant_id: T,
      class_id: 'c1',
      subject_id: 's1',
      title: 't',
      description: '',
      due_date: null,
      max_score: null,
      created_by: U,
      created_at: past,
      updated_at: past,
    });
    await service.createHomework(U, {
      class_id: 'c1',
      subject_id: 's1',
      title: 't',
    });
    const createArg = prisma.lms_assignments.create.mock.calls[0][0];
    expect(createArg.data.description).toBe('');
    expect(createArg.data.due_date).toBeNull();
    expect(createArg.data.max_score).toBeNull();
  });

  // ---- examPrep --------------------------------------------------------
  it('examPrep returns [] without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.examPrep(U, 'KCPE')).toEqual([]);
  });

  it('examPrep returns [] for non-KCPE exam types without querying', async () => {
    expect(await service.examPrep(U, 'BECE')).toEqual([]);
    expect(prisma.kcpe_prep_modules.findMany).not.toHaveBeenCalled();
  });

  it('examPrep maps kcpe modules for KCPE (and default)', async () => {
    prisma.kcpe_prep_modules.findMany.mockResolvedValue([
      {
        id: 'm1',
        tenant_id: T,
        subject: 'mathematics',
        topic: 'Fractions',
        subtopic: 'Adding fractions',
        content: { a: 1 },
        practice_questions: [{ q: '1+1' }],
        is_active: true,
        sequence_order: 2,
        created_at: past,
      },
      {
        id: 'm2',
        tenant_id: T,
        subject: 'english',
        topic: 'Grammar',
        subtopic: null,
        content: null,
        practice_questions: null,
        is_active: null,
        sequence_order: null,
        created_at: null,
      },
    ]);
    const res = await service.examPrep(U, 'KCPE');
    expect(res[0]).toEqual({
      id: 'm1',
      tenant_id: T,
      exam_type: 'KCPE',
      subject_area: 'mathematics',
      module_name: 'Fractions',
      description: 'Adding fractions',
      resources: { a: 1 },
      practice_questions: [{ q: '1+1' }],
      sequence_order: 2,
      is_active: true,
      created_at: past,
    });
    expect(res[1]).toEqual({
      id: 'm2',
      tenant_id: T,
      exam_type: 'KCPE',
      subject_area: 'english',
      module_name: 'Grammar',
      is_active: true,
      created_at: null,
    });
    // default (no examType) still queries KCPE
    const res2 = await service.examPrep(U);
    expect(res2).toHaveLength(2);
  });
});
