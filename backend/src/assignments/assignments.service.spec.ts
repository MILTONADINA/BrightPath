import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { AssignmentsService } from './assignments.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { LmsAssignmentPublicationService } from './journey/lms-assignment-publication.service';
import {
  ASSIGNMENT,
  INTENT,
  LEARNER,
  PUBLICATION,
  STUDENT,
  TEACHER,
  TENANT,
  VERSION,
  asPrisma,
  codeOf,
  journeyPrismaMock,
  withAssignment,
  withStaffAssignment,
} from './journey/lms-assignment-journey.spec-helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

jest.mock('./journey/lms-assignment-notification.helper', () => {
  const actual = jest.requireActual(
    './journey/lms-assignment-notification.helper',
  );
  return {
    ...actual,
    enqueueExternalDeliveries: jest.fn(actual.enqueueExternalDeliveries),
  };
});
const notification =
  require('./journey/lms-assignment-notification.helper') as {
    enqueueExternalDeliveries: jest.Mock;
  };

jest.mock('../common/capabilities/lms-assignment-journey.capabilities', () => {
  const actual = jest.requireActual(
    '../common/capabilities/lms-assignment-journey.capabilities',
  );
  return {
    ...actual,
    journeyCapabilitiesForRoles: () =>
      new Set(Object.values(actual.LMS_JOURNEY_CAPABILITY)),
  };
});

describe('AssignmentsService', () => {
  let service: AssignmentsService;
  let liveService: AssignmentsService;

  const mockPrismaService = staffedAt(
    {
      // remove() now holds the assignment locked FOR UPDATE across the submission
      // count: assignment_submissions.assignment_id is ON DELETE CASCADE, so an
      // unlocked count let a submission be erased silently.
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'assignment-1' }]),
      // create() serializes on withNaturalKeyLock; the void advisory lock is
      // effect-only and uses $executeRaw (INV-CONC-037).
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn((arg: unknown) =>
        typeof arg === 'function'
          ? (arg as (tx: unknown) => unknown)(mockPrismaService)
          : Promise.all(arg as Promise<unknown>[]),
      ),
      lms_assignments: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
        count: jest.fn(),
      },
      students: {
        findFirst: jest.fn(),
      },
      lms_submissions: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      // R20-02: remove() guards against cascade-wiping submitted/graded work.
      assignment_submissions: {
        count: jest.fn(),
      },
      // The assignment hard-delete purges its attachments (bytes then rows):
      // assignment_files.assignment_id has no FK, so nothing else ever would.
      assignment_files: {
        findMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      // R10-06: create/update FK-validate course/class/subject against the
      // caller tenant via assertAssignmentRefsInTenant.
      courses: { findFirst: jest.fn() },
      classes: { findFirst: jest.fn() },
      subjects: { findFirst: jest.fn() },
      terms: { findFirst: jest.fn() },
      class_subjects: { findMany: jest.fn().mockResolvedValue([]) },
      user_roles: {
        findMany: jest.fn().mockResolvedValue([
          { role: 'admin', organization_id: null },
          { role: 'teacher', organization_id: null },
          { role: 'student', organization_id: null },
        ]),
      },
    },
    'school-1',
  );

  // Storage double for the `uploads` bucket the attachment objects live in.
  const storageRemove = jest.fn();
  const storageFrom = jest.fn();
  const mockSupabaseService = {
    getClient: jest.fn(() => ({ storage: { from: storageFrom } })),
  };

  // Re-arm the FK-tenant guard happy path: every referenced FK is owned by the
  // caller's tenant by default (echo the queried id).
  const armRefGuard = () => {
    const ownEcho = (args: any) =>
      Promise.resolve(args?.where?.id ? { id: args.where.id } : null);
    mockPrismaService.courses.findFirst.mockImplementation(ownEcho);
    mockPrismaService.classes.findFirst.mockImplementation(ownEcho);
    mockPrismaService.subjects.findFirst.mockImplementation(ownEcho);
    mockPrismaService.terms.findFirst.mockImplementation(ownEcho);
    // Idempotency: default to NO duplicate so create() proceeds to insert; the
    // dedup test overrides findFirst to return an existing row. (clearAllMocks
    // resets calls but not implementations, so re-arm the happy path here.)
    mockPrismaService.lms_assignments.findFirst.mockResolvedValue(null);
    // R20-02: default to no submitted/graded dependents so the delete
    // happy-path proceeds; the guard test overrides this to a positive count.
    mockPrismaService.assignment_submissions.count.mockResolvedValue(0);
    // Attachment purge happy path: no attachments, storage remove succeeds.
    mockPrismaService.assignment_files.findMany.mockResolvedValue([]);
    mockPrismaService.assignment_files.deleteMany.mockResolvedValue({
      count: 0,
    });
    storageRemove.mockResolvedValue({ error: null });
    storageFrom.mockReturnValue({ remove: storageRemove });
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssignmentsService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: SupabaseService, useValue: mockSupabaseService },
      ],
    }).compile();

    liveService = module.get<AssignmentsService>(AssignmentsService);
    // Most legacy unit calls predate controller-forwarded actor context. Keep
    // those cases on the legitimate tenant-wide ADMIN path while explicit
    // caller tests continue to exercise their supplied identity/roles.
    service = new Proxy(liveService, {
      get(target, property, receiver) {
        const value = Reflect.get(target, property, receiver);
        if (typeof value !== 'function') return value;
        return (...incoming: unknown[]) => {
          const args = [...incoming];
          if (property === 'create') args[3] ??= ['admin'];
          if (property === 'findAll') {
            args[5] ??= ['admin'];
            args[6] ??= 'user-1';
          }
          if (property === 'findOne') {
            args[2] ??= 'user-1';
            args[3] ??= ['admin'];
          }
          if (
            ['update', 'publish', 'close', 'remove'].includes(String(property))
          ) {
            args[3] ??= property === 'update' ? 'user-1' : undefined;
            if (property === 'update') args[4] ??= ['admin'];
            else {
              args[2] ??= 'user-1';
              args[3] ??= ['admin'];
            }
          }
          return value.apply(target, args);
        };
      },
    });
    armRefGuard();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('findOne — branch edge cases', async () => {
    // Preserve the historical call through the legacy actor-injecting proxy.
    await expect(
      Reflect.apply(service.findOne, service, []),
    ).resolves.toBeNull();
    expect(mockPrismaService.lms_assignments.findFirst).toHaveBeenCalledTimes(
      1,
    );
    expect(mockPrismaService.lms_assignments.findFirst).toHaveBeenCalledWith({
      where: { id: undefined, tenant_id: undefined },
      select: {
        id: true,
        class_id: true,
        subject_id: true,
        created_by: true,
        max_score: true,
        classes: { select: { organization_id: true } },
      },
    });
    expect(mockPrismaService.user_roles.findMany).not.toHaveBeenCalled();
    expect(mockPrismaService.lms_submissions.findMany).not.toHaveBeenCalled();
    expect(mockPrismaService.assignment_files.findMany).not.toHaveBeenCalled();
  });

  it('findOne without the legacy proxy refuses an absent actor before any query', async () => {
    await expect(
      Reflect.apply(liveService.findOne, liveService, []),
    ).rejects.toThrow(UnauthorizedException);
    expect(mockPrismaService.lms_assignments.findFirst).not.toHaveBeenCalled();
    expect(mockPrismaService.user_roles.findMany).not.toHaveBeenCalled();
    expect(mockPrismaService.assignment_files.findMany).not.toHaveBeenCalled();
  });

  describe('create', () => {
    it('should create an assignment with correct tenant_id', async () => {
      const dto = {
        course_id: 'course-1',
        class_section_id: 'class-1',
        subject_id: 'subject-1',
        title: 'Homework 1',
        due_date: '2025-06-01',
      };
      mockPrismaService.lms_assignments.create.mockResolvedValue({
        id: 'assign-1',
        ...dto,
      });

      const result = await service.create(dto as any, 'tenant-1', 'user-1');

      expect(mockPrismaService.lms_assignments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
      expect(result.id).toBe('assign-1');
    });

    it('is idempotent — returns the existing row on a duplicate double-submit', async () => {
      const dto = {
        course_id: 'course-1',
        class_section_id: 'class-1',
        title: 'Homework 1',
        due_date: '2025-06-01',
        total_points: 100,
        assignment_type: 'homework',
        term_id: 'term-1',
      };
      // Natural-key (tenant, course, class, title, due_date) match → existing row.
      mockPrismaService.lms_assignments.findFirst
        .mockResolvedValueOnce({ id: 'assign-existing' })
        .mockResolvedValueOnce({ id: 'assign-existing', ...dto });

      const result = await service.create(dto as any, 'tenant-1', 'user-1');

      expect(result.id).toBe('assign-existing');
      expect(mockPrismaService.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
      );
      expect(mockPrismaService.lms_assignments.create).not.toHaveBeenCalled();
      expect(mockPrismaService.lms_assignments.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 'tenant-1',
            title: 'Homework 1',
            course_id: 'course-1',
            class_id: 'class-1',
            due_date: '2025-06-01',
          }),
        }),
      );
      expect(
        mockPrismaService.lms_assignments.findFirst,
      ).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          where: { id: 'assign-existing', tenant_id: 'tenant-1' },
        }),
      );
    });

    it('should set created_by to the userId', async () => {
      const dto = {
        course_id: 'course-1',
        class_section_id: 'class-1',
        title: 'Test Assignment',
        due_date: '2025-07-01',
        total_points: 100,
        assignment_type: 'homework',
        term_id: 'term-1',
      };
      mockPrismaService.lms_assignments.create.mockResolvedValue({
        id: 'a-1',
        ...dto,
      });

      await service.create(dto as any, 'tenant-1', 'teacher-123');

      expect(mockPrismaService.lms_assignments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ created_by: 'teacher-123' }),
        }),
      );
    });

    it('should default to draft status when no status provided', async () => {
      const dto = {
        course_id: 'course-1',
        class_section_id: 'class-1',
        title: 'Draft Assignment',
        due_date: '2025-08-01',
        total_points: 50,
        assignment_type: 'project',
        term_id: 'term-1',
      };
      mockPrismaService.lms_assignments.create.mockResolvedValue({
        id: 'a-2',
        ...dto,
      });

      await service.create(dto as any, 'tenant-1', 'user-1');

      // No `status` column exists — an unpublished create maps to is_published:false.
      expect(mockPrismaService.lms_assignments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ is_published: false }),
        }),
      );
    });

    it('should map total_points to max_score and class_section_id to class_id', async () => {
      const dto = {
        course_id: 'course-1',
        class_section_id: 'class-99',
        title: 'Mapped Fields',
        due_date: '2025-09-01',
        total_points: 75,
        assignment_type: 'quiz',
        term_id: 'term-1',
      };
      mockPrismaService.lms_assignments.create.mockResolvedValue({ id: 'a-3' });

      await service.create(dto as any, 'tenant-1', 'user-1');

      expect(mockPrismaService.lms_assignments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            max_score: 75,
            class_id: 'class-99',
            assignment_type: 'quiz',
            term_id: 'term-1',
          }),
        }),
      );
    });

    // lms_assignments.description is NOT NULL with no default: an omitted
    // (optional) description must coalesce to '' or the insert would 400/500.
    it('coalesces an omitted description to an empty string', async () => {
      const dto = {
        course_id: 'course-1',
        class_section_id: 'class-1',
        title: 'No Description',
        due_date: '2025-10-01',
        total_points: 20,
        assignment_type: 'homework',
        term_id: 'term-1',
      };
      mockPrismaService.lms_assignments.create.mockResolvedValue({ id: 'a-4' });

      await service.create(dto as any, 'tenant-1', 'user-1');

      expect(mockPrismaService.lms_assignments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ description: '' }),
        }),
      );
    });

    // R10-06: a tenant-A caller referencing a tenant-B class must be rejected
    // BEFORE the write — the later include join would otherwise leak it.
    it('rejects a cross-tenant class_section_id and never creates', async () => {
      mockPrismaService.classes.findFirst.mockResolvedValue(null);
      await expect(
        service.create(
          {
            course_id: 'course-1',
            class_section_id: 'foreign-class',
            subject_id: 'subject-1',
            title: 'X',
            due_date: '2025-06-01',
          } as any,
          'tenant-1',
          'user-1',
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrismaService.lms_assignments.create).not.toHaveBeenCalled();
    });

    it('rejects a cross-tenant subject_id and never creates', async () => {
      mockPrismaService.subjects.findFirst.mockResolvedValue(null);
      await expect(
        service.create(
          {
            course_id: 'course-1',
            class_section_id: 'class-1',
            subject_id: 'foreign-subject',
            title: 'X',
            due_date: '2025-06-01',
          } as any,
          'tenant-1',
          'user-1',
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrismaService.lms_assignments.create).not.toHaveBeenCalled();
    });

    it('rejects a cross-tenant course_id and never creates', async () => {
      mockPrismaService.courses.findFirst.mockResolvedValue(null);
      await expect(
        service.create(
          {
            course_id: 'foreign-course',
            class_section_id: 'class-1',
            title: 'X',
            due_date: '2025-06-01',
          } as any,
          'tenant-1',
          'user-1',
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrismaService.lms_assignments.create).not.toHaveBeenCalled();
    });

    it('rejects a cross-tenant term_id and never creates', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue(null);
      await expect(
        service.create(
          {
            course_id: 'course-1',
            class_section_id: 'class-1',
            assignment_type: 'homework',
            term_id: 'foreign-term',
            title: 'X',
            due_date: '2025-06-01',
          } as any,
          'tenant-1',
          'user-1',
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrismaService.lms_assignments.create).not.toHaveBeenCalled();
    });

    it('fails closed with an actionable 503 before the assignment metadata migration is live', async () => {
      mockPrismaService.lms_assignments.create.mockRejectedValueOnce({
        code: 'P2022',
        meta: { code: '42703', column: 'assignment_type' },
      });

      await expect(
        service.create(
          {
            course_id: 'course-1',
            class_section_id: 'class-1',
            assignment_type: 'homework',
            term_id: 'term-1',
            title: 'Migration-gated assignment',
            due_date: '2026-08-25',
          } as any,
          'tenant-1',
          'user-1',
        ),
      ).rejects.toThrow(
        /20260825131500_add_lms_assignment_type_term\.sql has not been applied/,
      );
      expect(mockPrismaService.lms_assignments.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('findAll', () => {
    const baseMockAssignment = {
      id: 'assign-1',
      tenant_id: 'tenant-1',
      is_published: false,
      courses: { id: 'course-1', name: 'Math' },
      classes: { id: 'class-1', name: 'Form 1A' },
      users: { id: 'user-1', first_name: 'John', last_name: 'Doe' },
    };

    it('does not turn a pre-migration assignment read into an opaque P2022', async () => {
      mockPrismaService.lms_assignments.findMany.mockRejectedValueOnce({
        code: 'P2022',
        meta: { code: '42703', column: 'term_id' },
      });

      await expect(service.findAll('tenant-1')).rejects.toThrow(
        /20260825131500_add_lms_assignment_type_term\.sql has not been applied/,
      );
      expect(mockPrismaService.lms_assignments.count).not.toHaveBeenCalled();
    });

    it('returns teacher-owned assignments including drafts', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([
        baseMockAssignment,
      ]);

      // A teacher may see drafts only through ownership/teaching authority.
      const result = await service.findAll(
        'tenant-1',
        undefined,
        undefined,
        undefined,
        undefined,
        ['teacher'],
      );

      expect(result).toHaveLength(1);
      expect(mockPrismaService.lms_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            OR: [{ OR: [{ created_by: 'user-1' }] }],
          },
        }),
      );
    });

    it('forces is_published=true for a non-staff (student) caller, hiding drafts', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([]);

      // Even asking for status=draft, a student may not see unpublished work.
      await service.findAll(
        'tenant-1',
        undefined,
        undefined,
        undefined,
        'draft',
        ['student'],
      );

      expect(mockPrismaService.lms_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            is_published: false,
            OR: [
              {
                is_published: true,
                AND: [
                  {
                    classes: {
                      is: {
                        class_sections: {
                          some: {
                            tenant_id: 'tenant-1',
                            student_enrollments: {
                              some: {
                                tenant_id: 'tenant-1',
                                status: { in: ENROLLED_STATUSES },
                                deleted_at: null,
                                students: {
                                  is: {
                                    profile_id: 'user-1',
                                    tenant_id: 'tenant-1',
                                    deleted_at: null,
                                  },
                                },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                ],
              },
            ],
          },
        }),
      );
    });

    it('should map is_published=true to status published', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([
        { ...baseMockAssignment, is_published: true },
      ]);

      const result = await service.findAll('tenant-1');

      expect(result[0].status).toBe('published');
    });

    it('should map is_published=false to status draft', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([
        { ...baseMockAssignment, is_published: false },
      ]);

      const result = await service.findAll('tenant-1');

      expect(result[0].status).toBe('draft');
    });

    it('should include created_by_profile from users relation', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([
        baseMockAssignment,
      ]);

      const result = await service.findAll('tenant-1');

      expect(result[0].created_by_profile).toEqual({
        id: 'user-1',
        full_name: 'John Doe',
      });
    });

    it('should return null created_by_profile when users is null', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([
        { ...baseMockAssignment, users: null },
      ]);

      const result = await service.findAll('tenant-1');

      expect(result[0].created_by_profile).toBeNull();
    });

    it('should filter by courseId when provided', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([]);

      await service.findAll('tenant-1', 'course-1');

      expect(mockPrismaService.lms_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ course_id: 'course-1' }),
        }),
      );
    });

    it('should filter by classId when provided', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([]);

      await service.findAll('tenant-1', undefined, 'class-1');

      expect(mockPrismaService.lms_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ class_id: 'class-1' }),
        }),
      );
    });

    it('should filter published status as is_published=true', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([]);

      await service.findAll(
        'tenant-1',
        undefined,
        undefined,
        undefined,
        'published',
      );

      expect(mockPrismaService.lms_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ is_published: true }),
        }),
      );
    });

    it('should filter draft status as is_published=false (staff caller)', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([]);

      // Only staff may view drafts; a non-staff caller is forced to published.
      await service.findAll(
        'tenant-1',
        undefined,
        undefined,
        undefined,
        'draft',
        ['teacher'],
      );

      expect(mockPrismaService.lms_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ is_published: false }),
        }),
      );
    });

    it('returns an explicit cursor page instead of silently truncating the register', async () => {
      mockPrismaService.lms_assignments.findMany.mockResolvedValue([
        {
          ...baseMockAssignment,
          id: 'assignment-1',
          created_at: new Date('2026-08-25T10:00:00Z'),
        },
        {
          ...baseMockAssignment,
          id: 'assignment-2',
          created_at: new Date('2026-08-25T09:00:00Z'),
        },
      ]);
      mockPrismaService.lms_assignments.count.mockResolvedValue(2);

      const result = (await service.findAll(
        'tenant-1',
        undefined,
        undefined,
        undefined,
        undefined,
        ['admin'],
        'user-1',
        { limit: 1 },
      )) as any;

      expect(result.data).toHaveLength(1);
      expect(result.meta).toMatchObject({
        total: 2,
        limit: 1,
        hasMore: true,
      });
      expect(result.meta.nextCursor).toEqual(expect.any(String));
      expect(mockPrismaService.lms_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 2 }),
      );
    });
  });

  describe('findOne', () => {
    it('should return assignment with status mapped and profile', async () => {
      const mockAssignment = {
        id: 'assign-1',
        tenant_id: 'tenant-1',
        is_published: true,
        courses: {},
        classes: {},
        users: { id: 'u-1', first_name: 'Jane', last_name: 'Smith' },
        assignment_submissions: [],
      };
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue(
        mockAssignment,
      );

      const result = await service.findOne('assign-1', 'tenant-1');

      expect(result).not.toBeNull();
      expect(result!.status).toBe('published');
      expect(result!.created_by_profile).toEqual({
        id: 'u-1',
        full_name: 'Jane Smith',
      });
    });

    it('scopes submissions to the caller for a STUDENT (object-level auth), full for a privileged grader', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        tenant_id: 'tenant-1',
        created_by: 'teacher-1',
        class_id: 'class-owner-tag',
        subject_id: 'subject-owner-tag',
        is_published: true,
        courses: {},
        classes: {},
        users: null,
        assignment_submissions: [],
      });
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 'stu-9' });

      // STUDENT caller: submissions include is scoped to their own students.id
      await service.findOne('a1', 'tenant-1', 'user-1', ['student']);
      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            profile_id: 'user-1',
            tenant_id: 'tenant-1',
            deleted_at: null,
          },
        }),
      );
      expect(
        mockPrismaService.lms_assignments.findFirst.mock.calls.find(
          ([query]) => query.select?.assignment_submissions,
        )![0].select.assignment_submissions,
      ).toEqual({ where: { student_id: 'stu-9' } });

      // Owning teacher: full submissions include, no student lookup.
      mockPrismaService.students.findFirst.mockClear();
      await service.findOne('a1', 'tenant-1', 'teacher-1', ['teacher']);
      expect(mockPrismaService.students.findFirst).not.toHaveBeenCalled();
      const owningTeacherRead =
        mockPrismaService.lms_assignments.findFirst.mock.calls.find(
          ([query]) => query.select?.assignment_submissions === true,
        );
      expect(owningTeacherRead).toBeDefined();
      expect(owningTeacherRead![0].where).toEqual({
        id: 'a1',
        tenant_id: 'tenant-1',
        class_id: 'class-owner-tag',
      });
    });

    it('should return null when assignment not found', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue(null);

      const result = await service.findOne('nonexistent', 'tenant-1');

      expect(result).toBeNull();
    });

    it('should include assignment_submissions in the result', async () => {
      const mockAssignment = {
        id: 'assign-1',
        tenant_id: 'tenant-1',
        is_published: true,
        courses: {},
        classes: {},
        users: null,
        assignment_submissions: [{ id: 'sub-1', student_id: 'student-1' }],
      };
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue(
        mockAssignment,
      );

      const result = await service.findOne('assign-1', 'tenant-1');

      expect(result!.assignment_submissions).toHaveLength(1);
    });

    it('hydrates uploaded assignment_files into the detail response', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'assign-1',
        tenant_id: 'tenant-1',
        class_id: 'class-1',
        is_published: true,
        courses: {},
        classes: {},
        users: null,
        assignment_submissions: [],
      });
      mockPrismaService.assignment_files.findMany.mockResolvedValueOnce([
        {
          id: 'file-1',
          file_name: 'worksheet.pdf',
          file_path: 'assignments/assign-1/worksheet.pdf',
          mime_type: 'application/pdf',
          file_size: 1234,
        },
      ]);

      const result = await service.findOne('assign-1', 'tenant-1');

      expect(mockPrismaService.assignment_files.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', assignment_id: 'assign-1' },
          orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
          take: 1000,
          select: {
            id: true,
            file_name: true,
            file_path: true,
            file_size: true,
            mime_type: true,
          },
        }),
      );
      expect(
        mockPrismaService.assignment_files.findMany.mock.calls[0][0].select,
      ).not.toHaveProperty('updated_at');
      expect(result?.files).toEqual([
        {
          id: 'file-1',
          name: 'worksheet.pdf',
          url: 'assignments/assign-1/worksheet.pdf',
          type: 'application/pdf',
          size: 1234,
        },
      ]);
    });

    // Draft-hide invariant: a non-staff caller (student/parent) must not read an
    // unpublished assignment even by direct id — 404 (null), mirroring findAll.
    it('returns null for a DRAFT assignment fetched by a non-staff caller', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'assign-draft',
        tenant_id: 'tenant-1',
        created_by: 'u1',
        class_id: 'class-draft-owner-tag',
        subject_id: 'subject-draft-owner-tag',
        is_published: false,
        courses: {},
        classes: {},
        users: null,
        assignment_submissions: [],
      });

      const asStudent = await service.findOne(
        'assign-draft',
        'tenant-1',
        'u1',
        ['student'],
      );
      expect(asStudent).toBeNull();

      const asTeacher = await service.findOne(
        'assign-draft',
        'tenant-1',
        'u1',
        ['teacher'],
      );
      expect(asTeacher).not.toBeNull();
    });

    // A learner-only caller may read one published assignment of a class they
    // are enrolled in; the by-id fetch must not reach past the list.
    it('constrains a learner-only by-id read to a published assignment of an enrolled class', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        tenant_id: 'tenant-1',
        class_id: 'class-1',
        is_published: true,
        courses: {},
        classes: {},
        users: null,
        assignment_submissions: [],
      });
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 'stu-9' });

      await service.findOne('a1', 'tenant-1', 'user-1', ['student']);

      const where = mockPrismaService.lms_assignments.findFirst.mock.calls.find(
        ([query]) => query.select?.assignment_submissions,
      )![0].where;
      expect(where).toMatchObject({
        id: 'a1',
        tenant_id: 'tenant-1',
        class_id: 'class-1',
        is_published: true,
      });
      const enrolment = JSON.stringify(where.AND);
      expect(enrolment).toContain('student_enrollments');
      expect(enrolment).toContain('"profile_id":"user-1"');
    });
  });

  describe('update', () => {
    it('should update assignment after verifying ownership', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'assign-1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.lms_assignments.update.mockResolvedValue({
        id: 'assign-1',
        title: 'Updated Title',
      });

      const result = await service.update('assign-1', 'tenant-1', {
        title: 'Updated Title',
      } as any);

      expect(result.title).toBe('Updated Title');
    });

    it('should throw NotFoundException when assignment not found', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue(null);

      await expect(
        service.update('bad-id', 'tenant-1', {} as any),
      ).rejects.toThrow(NotFoundException);
    });

    it('forbids a plain teacher editing another teacher assignment', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'assign-1',
        tenant_id: 'tenant-1',
        created_by: 'other-teacher',
      });
      await expect(
        service.update('assign-1', 'tenant-1', {} as any, 'me', ['teacher']),
      ).rejects.toThrow('You can only grade submissions');
      expect(mockPrismaService.lms_assignments.update).not.toHaveBeenCalled();
    });

    it('allows the creator to edit their own assignment', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'assign-1',
        tenant_id: 'tenant-1',
        created_by: 'me',
      });
      mockPrismaService.lms_assignments.update.mockResolvedValue({ id: 'a' });
      await expect(
        service.update('assign-1', 'tenant-1', {} as any, 'me', ['teacher']),
      ).resolves.toBeDefined();
    });

    it('allows a privileged role (admin) to edit any assignment', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'assign-1',
        tenant_id: 'tenant-1',
        created_by: 'someone-else',
      });
      mockPrismaService.lms_assignments.update.mockResolvedValue({ id: 'a' });
      await expect(
        service.update('assign-1', 'tenant-1', {} as any, 'admin-user', [
          'admin',
        ]),
      ).resolves.toBeDefined();
    });

    it('maps course_id/subject_id/class_section_id and total_points into the write', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'a-1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.lms_assignments.update.mockResolvedValue({ id: 'a-1' });

      await service.update('a-1', 'tenant-1', {
        course_id: 'course-99',
        subject_id: 'subject-99',
        class_section_id: 'class-99',
        total_points: 200,
      } as any);

      // Editing course/subject must no longer be silently dropped.
      expect(mockPrismaService.lms_assignments.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            course_id: 'course-99',
            subject_id: 'subject-99',
            class_id: 'class-99',
            max_score: 200,
          }),
        }),
      );
    });

    it('writes submission-policy fields when supplied', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'a-1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.lms_assignments.update.mockResolvedValue({ id: 'a-1' });

      await service.update('a-1', 'tenant-1', {
        allow_late_submission: false,
        late_penalty_percent: 25,
      } as any);

      expect(mockPrismaService.lms_assignments.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            allow_late_submission: false,
            late_penalty_percent: 25,
          }),
        }),
      );
    });

    it('omits submission-policy fields from the write when not supplied', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'a-1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.lms_assignments.update.mockResolvedValue({ id: 'a-1' });

      await service.update('a-1', 'tenant-1', { title: 'X' } as any);

      const writtenData =
        mockPrismaService.lms_assignments.update.mock.calls[0][0].data;
      expect('allow_late_submission' in writtenData).toBe(false);
      expect('late_penalty_percent' in writtenData).toBe(false);
    });

    // Floor guard: lowering max_score below an already-graded submission's score
    // must be refused (400) and NEVER write — the assessment twin precedent.
    it('rejects lowering max_score below a graded submission (400, no write)', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'a-1',
        tenant_id: 'tenant-1',
        max_score: 100,
      });
      // one graded submission scored above the proposed new max
      mockPrismaService.assignment_submissions.count.mockResolvedValue(1);

      await expect(
        service.update('a-1', 'tenant-1', { total_points: 50 } as any),
      ).rejects.toThrow(BadRequestException);
      expect(
        mockPrismaService.assignment_submissions.count,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            assignment_id: 'a-1',
            tenant_id: 'tenant-1',
            score: { gt: 50 },
          }),
        }),
      );
      expect(mockPrismaService.lms_assignments.update).not.toHaveBeenCalled();
    });

    it('allows lowering max_score when no graded submission exceeds it', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'a-1',
        tenant_id: 'tenant-1',
        max_score: 100,
      });
      mockPrismaService.assignment_submissions.count.mockResolvedValue(0);
      mockPrismaService.lms_assignments.update.mockResolvedValue({ id: 'a-1' });

      await service.update('a-1', 'tenant-1', { total_points: 50 } as any);

      expect(mockPrismaService.lms_assignments.update).toHaveBeenCalled();
    });

    // R10-06: re-pointing an owned assignment at a foreign tenant's class is the
    // same FK hole — reject after ownership check, before the write.
    it('rejects re-pointing class_section_id at a cross-tenant class', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'a-1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.classes.findFirst.mockResolvedValue(null);
      await expect(
        service.update('a-1', 'tenant-1', {
          class_section_id: 'foreign-class',
        } as any),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrismaService.lms_assignments.update).not.toHaveBeenCalled();
    });

    // R10-06: re-pointing course_id at a foreign tenant is the same FK hole.
    it('rejects re-pointing course_id at a cross-tenant course', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'a-1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.courses.findFirst.mockResolvedValue(null);
      await expect(
        service.update('a-1', 'tenant-1', {
          course_id: 'foreign-course',
        } as any),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrismaService.lms_assignments.update).not.toHaveBeenCalled();
    });

    // R10-06: re-pointing subject_id at a foreign tenant is the same FK hole.
    it('rejects re-pointing subject_id at a cross-tenant subject', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'a-1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.subjects.findFirst.mockResolvedValue(null);
      await expect(
        service.update('a-1', 'tenant-1', {
          subject_id: 'foreign-subject',
        } as any),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrismaService.lms_assignments.update).not.toHaveBeenCalled();
    });
  });

  describe('publish', () => {
    // Feature 64 FR-001: the legacy flag flip without a version is retired; publishing is
    // POST /assignments/:id/publications (LmsAssignmentPublicationService).
    it('never flips is_published without a version and answers LEGACY_PATH_DENIED', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'a-1',
        tenant_id: 'tenant-1',
      });

      expect(await codeOf(service.publish('a-1', 'tenant-1'))).toBe(
        'LMS.ASSIGNMENT.LEGACY_PATH_DENIED',
      );
      expect(mockPrismaService.lms_assignments.update).not.toHaveBeenCalled();
      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
    });

    it('denies the same way for a nonexistent assignment (no existence probe)', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue(null);

      expect(await codeOf(service.publish('bad-id', 'tenant-1'))).toBe(
        'LMS.ASSIGNMENT.LEGACY_PATH_DENIED',
      );
      expect(
        mockPrismaService.lms_assignments.findFirst,
      ).not.toHaveBeenCalled();
    });
  });

  describe('close', () => {
    it('should set is_published to false after verifying ownership', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'a-1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.lms_assignments.update.mockResolvedValue({
        id: 'a-1',
        is_published: false,
      });

      const result = await service.close('a-1', 'tenant-1');

      expect(result.is_published).toBe(false);
      expect(mockPrismaService.lms_assignments.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'a-1', tenant_id: 'tenant-1', class_id: undefined },
          data: { is_published: false },
        }),
      );
    });

    it('should throw NotFoundException when closing nonexistent assignment', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue(null);

      await expect(service.close('bad-id', 'tenant-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('should delete assignment after verifying ownership', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'a-1',
        tenant_id: 'tenant-1',
      });
      (mockPrismaService.lms_assignments as any).deleteMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });

      const result = await service.remove('a-1', 'tenant-1');

      expect(result.count).toBe(1);
    });

    it('should throw NotFoundException when deleting nonexistent assignment', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue(null);

      await expect(service.remove('bad-id', 'tenant-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('REGRESSION: locks the assignment across the submission count', async () => {
      // The old code counted on this.prisma, then deleted on this.prisma, and
      // relied on a P2003 catch as its "database-backed final guard". That
      // branch is unreachable: assignment_submissions.assignment_id is
      // ON DELETE CASCADE, so PostgreSQL erases the submissions rather than
      // raising a foreign-key violation.
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'assignment-1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.assignment_submissions.count.mockResolvedValue(0);
      mockPrismaService.lms_assignments.deleteMany.mockResolvedValue({
        count: 1,
      });

      await service.remove('assignment-1', 'tenant-1', 'user-1', ['admin']);

      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      expect(typeof mockPrismaService.$transaction.mock.calls[0][0]).toBe(
        'function',
      );
      const sql = JSON.stringify(mockPrismaService.$queryRaw.mock.calls[0][0]);
      expect(sql).toMatch(/FOR UPDATE/);
      expect(sql).toMatch(/public\.lms_assignments/);
    });

    it('should scope deleteMany by tenant_id for safety', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'a-1',
        tenant_id: 'tenant-1',
      });
      (mockPrismaService.lms_assignments as any).deleteMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });

      await service.remove('a-1', 'tenant-1');

      expect(
        (mockPrismaService.lms_assignments as any).deleteMany,
      ).toHaveBeenCalledWith({
        where: { id: 'a-1', tenant_id: 'tenant-1' },
      });
    });

    // R20-02: deleting an assignment with any non-draft student work would
    // cascade-wipe that work (onDelete: Cascade, no deleted_at). Block it.
    it('blocks the hard-delete when non-draft submissions exist and never deletes', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'a-1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.assignment_submissions.count.mockResolvedValue(3);
      (mockPrismaService.lms_assignments as any).deleteMany = jest.fn();

      await expect(service.remove('a-1', 'tenant-1')).rejects.toThrow(
        ConflictException,
      );
      expect(
        (mockPrismaService.lms_assignments as any).deleteMany,
      ).not.toHaveBeenCalled();
    });

    // Every persisted submission row is student work, including content-bearing drafts.
    it('guard counts all statuses so drafts, late and returned work block', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'a-1',
        tenant_id: 'tenant-1',
      });
      // Simulate a 'late'/'returned' submission being counted by the guard.
      mockPrismaService.assignment_submissions.count.mockResolvedValue(2);
      (mockPrismaService.lms_assignments as any).deleteMany = jest.fn();

      await expect(service.remove('a-1', 'tenant-1')).rejects.toThrow(
        ConflictException,
      );
      expect(
        mockPrismaService.assignment_submissions.count,
      ).toHaveBeenCalledWith({
        where: {
          assignment_id: 'a-1',
          tenant_id: 'tenant-1',
        },
      });
      expect(
        (mockPrismaService.lms_assignments as any).deleteMany,
      ).not.toHaveBeenCalled();
    });

    it('counts only tenant-scoped submissions for the guard', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'a-1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.assignment_submissions.count.mockResolvedValue(0);
      (mockPrismaService.lms_assignments as any).deleteMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });

      await service.remove('a-1', 'tenant-1');

      expect(
        mockPrismaService.assignment_submissions.count,
      ).toHaveBeenCalledWith({
        where: {
          assignment_id: 'a-1',
          tenant_id: 'tenant-1',
        },
      });
    });

    it('blocks deletion when a content-bearing draft exists', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'a-1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.assignment_submissions.count.mockResolvedValue(1);
      (mockPrismaService.lms_assignments as any).deleteMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });

      await expect(service.remove('a-1', 'tenant-1')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(
        (mockPrismaService.lms_assignments as any).deleteMany,
      ).not.toHaveBeenCalled();
    });

    it('returns 409 when student work commits after the friendly pre-check', async () => {
      mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
        id: 'a-1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.assignment_submissions.count.mockResolvedValue(0);
      (mockPrismaService.lms_assignments as any).deleteMany = jest
        .fn()
        .mockRejectedValue({ code: 'P2003' });

      await expect(service.remove('a-1', 'tenant-1')).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    // ---- attachment purge on the assignment hard-delete ----
    //
    // assignment_files.assignment_id carries NO foreign key (baseline DDL
    // constrains only tenant_id and uploaded_by), so deleting the assignment
    // used to leave the attachment rows behind untouched. Nothing can delete
    // them afterwards — removeAssignmentFile() looks the parent assignment up
    // and 404s — so their objects in the public `uploads` bucket stayed
    // retrievable at their already-distributed getPublicUrl links forever.
    describe('attachment purge', () => {
      const ATTACHMENTS = [
        { id: 'file-1', file_path: 'tenant-1/assignments/a-1/brief.pdf' },
        { id: 'file-2', file_path: 'tenant-1/assignments/a-1/rubric.pdf' },
      ];

      let errorSpy: jest.SpyInstance;
      let logSpy: jest.SpyInstance;
      let warnSpy: jest.SpyInstance;

      beforeEach(() => {
        mockPrismaService.lms_assignments.findFirst.mockResolvedValue({
          id: 'a-1',
          tenant_id: 'tenant-1',
        });
        mockPrismaService.lms_assignments.deleteMany.mockResolvedValue({
          count: 1,
        });
        mockPrismaService.assignment_files.findMany.mockResolvedValue(
          ATTACHMENTS,
        );
        mockPrismaService.assignment_files.deleteMany.mockResolvedValue({
          count: 2,
        });
        errorSpy = jest
          .spyOn(Logger.prototype, 'error')
          .mockImplementation(() => undefined);
        logSpy = jest
          .spyOn(Logger.prototype, 'log')
          .mockImplementation(() => undefined);
        warnSpy = jest
          .spyOn(Logger.prototype, 'warn')
          .mockImplementation(() => undefined);
      });

      afterEach(() => {
        jest.restoreAllMocks();
      });

      it('REGRESSION: destroys every attachment object before dropping the assignment row', async () => {
        await service.remove('a-1', 'tenant-1');

        expect(storageFrom).toHaveBeenCalledWith('uploads');
        expect(storageRemove).toHaveBeenCalledTimes(2);
        expect(storageRemove).toHaveBeenNthCalledWith(1, [
          ATTACHMENTS[0].file_path,
        ]);
        expect(storageRemove).toHaveBeenNthCalledWith(2, [
          ATTACHMENTS[1].file_path,
        ]);
        // Bytes first, row second — a failure after the row delete would leave
        // an object nothing points at any more.
        expect(storageRemove.mock.invocationCallOrder[1]).toBeLessThan(
          mockPrismaService.lms_assignments.deleteMany.mock
            .invocationCallOrder[0],
        );
        expect(logSpy).toHaveBeenCalled();
        expect(warnSpy).not.toHaveBeenCalled();
      });

      it('REGRESSION: deletes the orphan-prone attachment rows, tenant-scoped', async () => {
        await service.remove('a-1', 'tenant-1');

        expect(
          mockPrismaService.assignment_files.findMany,
        ).toHaveBeenCalledWith({
          where: { assignment_id: 'a-1', tenant_id: 'tenant-1' },
          select: { id: true, file_path: true },
        });
        expect(
          mockPrismaService.assignment_files.deleteMany,
        ).toHaveBeenCalledWith({
          where: { assignment_id: 'a-1', tenant_id: 'tenant-1' },
        });
        // The row delete must land after the bytes are gone.
        expect(
          mockPrismaService.assignment_files.deleteMany.mock
            .invocationCallOrder[0],
        ).toBeGreaterThan(storageRemove.mock.invocationCallOrder[1]);
      });

      it('REGRESSION: purges inside the FOR UPDATE lock, after the submission guard', async () => {
        await service.remove('a-1', 'tenant-1');

        const lockOrder =
          mockPrismaService.$queryRaw.mock.invocationCallOrder[0];
        const guardOrder =
          mockPrismaService.assignment_submissions.count.mock
            .invocationCallOrder[0];
        const findOrder =
          mockPrismaService.assignment_files.findMany.mock
            .invocationCallOrder[0];
        expect(findOrder).toBeGreaterThan(lockOrder);
        expect(findOrder).toBeGreaterThan(guardOrder);
      });

      it('REGRESSION: fails closed — a storage outage aborts the whole delete', async () => {
        // supabase-js RESOLVES with { error } and never throws; an unchecked
        // remove() is exactly how the bytes outlived the metadata.
        storageRemove.mockResolvedValueOnce({
          error: { message: 'bucket unavailable' },
        });

        await expect(service.remove('a-1', 'tenant-1')).rejects.toBeInstanceOf(
          InternalServerErrorException,
        );
        expect(
          mockPrismaService.assignment_files.deleteMany,
        ).not.toHaveBeenCalled();
        expect(
          mockPrismaService.lms_assignments.deleteMany,
        ).not.toHaveBeenCalled();
        expect(errorSpy).toHaveBeenCalledWith(
          expect.stringContaining('ATTACHMENT_PURGE_FAILED'),
        );
      });

      it('REGRESSION: refuses a stored key outside the caller tenant and deletes nothing', async () => {
        mockPrismaService.assignment_files.findMany.mockResolvedValue([
          { id: 'file-x', file_path: 'tenant-2/assignments/a-1/victim.pdf' },
        ]);

        await expect(service.remove('a-1', 'tenant-1')).rejects.toBeInstanceOf(
          InternalServerErrorException,
        );
        expect(storageRemove).not.toHaveBeenCalled();
        expect(
          mockPrismaService.lms_assignments.deleteMany,
        ).not.toHaveBeenCalled();
      });

      it('404s without purging when the row vanishes between the ownership check and the lock', async () => {
        // verifyOwnership reads outside the transaction, so a concurrent delete
        // can land before FOR UPDATE takes hold. Destroying the attachment
        // bytes for an assignment somebody else already removed would be
        // unrecoverable, so nothing may be purged on this path.
        mockPrismaService.$queryRaw.mockResolvedValueOnce([]);

        await expect(service.remove('a-1', 'tenant-1')).rejects.toBeInstanceOf(
          NotFoundException,
        );
        expect(
          mockPrismaService.assignment_files.findMany,
        ).not.toHaveBeenCalled();
        expect(storageRemove).not.toHaveBeenCalled();
        expect(
          mockPrismaService.lms_assignments.deleteMany,
        ).not.toHaveBeenCalled();
      });

      it('deletes an assignment that has no attachments without touching storage', async () => {
        mockPrismaService.assignment_files.findMany.mockResolvedValue([]);
        mockPrismaService.assignment_files.deleteMany.mockResolvedValue({
          count: 0,
        });

        const result = await service.remove('a-1', 'tenant-1');

        expect(result.count).toBe(1);
        expect(storageRemove).not.toHaveBeenCalled();
        expect(mockPrismaService.lms_assignments.deleteMany).toHaveBeenCalled();
      });
    });
  });
});

/**
 * Feature 64 D3 anchors (Test Coverage Map). The legacy service path can no longer create a
 * publication at all, and the one versioned publication path is atomic: a rollback leaves no
 * audience-visible publication and no dispatchable delivery, and a notification failure after
 * the commit never undoes or duplicates the publication.
 */
function legacyServiceWith(prisma: ReturnType<typeof journeyPrismaMock>) {
  const lms = prisma.lms_assignments as unknown as Record<string, jest.Mock>;
  lms.update = jest.fn();
  return new AssignmentsService(asPrisma(prisma), {} as SupabaseService);
}

function publishablePrisma() {
  const prisma = journeyPrismaMock();
  withAssignment(prisma);
  withStaffAssignment(prisma);
  prisma.students.findMany.mockResolvedValue([
    { id: STUDENT, profile_id: LEARNER },
  ]);
  prisma.assignment_versions.create.mockResolvedValue({
    id: VERSION,
    version_no: 1,
  });
  prisma.assignment_publications.create.mockResolvedValue({
    id: PUBLICATION,
    version_id: VERSION,
    audience_count: 1,
  });
  return prisma;
}

describe('BP-BLUEPRINT-0653-001', () => {
  it('BP-BLUEPRINT-0653-AC-001: Publication is atomic and notification failure never changes it', async () => {
    // The legacy service path writes nothing: no flag flip, no transaction.
    const legacyPrisma = journeyPrismaMock();
    const legacy = legacyServiceWith(legacyPrisma);
    expect(await codeOf(legacy.publish(ASSIGNMENT, TENANT, TEACHER))).toBe(
      'LMS.ASSIGNMENT.LEGACY_PATH_DENIED',
    );
    const lms = legacyPrisma.lms_assignments as unknown as Record<
      string,
      jest.Mock
    >;
    expect(lms.update).not.toHaveBeenCalled();
    expect(legacyPrisma.lms_assignments.updateMany).not.toHaveBeenCalled();
    expect(legacyPrisma.$transaction).not.toHaveBeenCalled();

    // The versioned path: a forced rollback leaves no publication and no delivery.
    const prisma = publishablePrisma();
    prisma.$transaction.mockRejectedValue(new Error('forced rollback'));
    const service = new LmsAssignmentPublicationService(asPrisma(prisma));
    await expect(
      service.publish(TENANT, TEACHER, ASSIGNMENT, {
        intent_id: INTENT,
        version: 0,
      }),
    ).rejects.toThrow('forced rollback');
    expect(prisma.assignment_publications.create).not.toHaveBeenCalled();
    expect(prisma.assignment_deliveries.createMany).not.toHaveBeenCalled();
    expect(notification.enqueueExternalDeliveries).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0653-001', () => {
  it('BP-BLUEPRINT-0653-FRESH019-AC-001: Publication is atomic and notification failure never changes it', async () => {
    const prisma = publishablePrisma();
    notification.enqueueExternalDeliveries.mockRejectedValueOnce(
      new Error('provider outage'),
    );
    const service = new LmsAssignmentPublicationService(asPrisma(prisma));
    // The commit happened before the external effect; its failure surfaces but the
    // publication is not rolled back, rewritten or duplicated.
    await expect(
      service.publish(TENANT, TEACHER, ASSIGNMENT, {
        intent_id: INTENT,
        version: 0,
      }),
    ).rejects.toThrow('provider outage');
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.assignment_publications.create).toHaveBeenCalledTimes(1);
    expect(prisma.assignment_publications.updateMany).not.toHaveBeenCalled();
    // The legacy flag is dual-written only inside the publication transaction.
    const flagWrites = prisma.lms_assignments.updateMany.mock.calls.length;
    expect(flagWrites).toBe(1);

    // A legacy publish afterwards cannot flip anything outside a version either.
    const legacyPrisma = journeyPrismaMock();
    expect(
      await codeOf(legacyServiceWith(legacyPrisma).publish(ASSIGNMENT, TENANT)),
    ).toBe('LMS.ASSIGNMENT.LEGACY_PATH_DENIED');
    expect(legacyPrisma.$transaction).not.toHaveBeenCalled();
  });
});
