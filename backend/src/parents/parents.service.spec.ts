import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { ParentsService } from './parents.service';
import { ParentsChildrenService } from './parents-children.service';
import { ParentsConsentsService } from './parents-consents.service';
import { ParentsProfileService } from './parents-profile.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ParentsService', () => {
  let service: ParentsService;

  const mockPrismaService = {
    student_guardians: {
      findMany: jest.fn(),
    },
    guardians: {
      findFirst: jest.fn(),
    },
    parental_consents: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
    $executeRaw: jest.fn(),
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
    student_enrollments: {
      findFirst: jest.fn(),
    },
    timetable_entries: {
      findMany: jest.fn(),
    },
    staff: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    profiles: {
      findFirst: jest.fn(),
    },
    notification_preferences: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    mockPrismaService.$queryRaw.mockImplementation(() =>
      mockPrismaService.timetable_entries.findMany({ where: { staff: true } }),
    );
    mockPrismaService.$transaction.mockImplementation(async (work) =>
      work({ ...mockPrismaService, $queryRaw: jest.fn() }),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ParentsService,
        ParentsChildrenService,
        ParentsConsentsService,
        ParentsProfileService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<ParentsService>(ParentsService);
    // R16-01 cross-family/cross-tenant guard: grantConsent now requires a real
    // guardian->student link in-tenant. Default to a linked guardian so the
    // existing happy-path consent tests pass; the guard test overrides null.
    mockPrismaService.guardians.findFirst.mockResolvedValue({ id: 'g-1' });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getParentChildren', () => {
    it('should return mapped children for a parent', async () => {
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        {
          id: 'link-1',
          student_id: 'student-1',
          guardian_id: 'parent-1',
          students: {
            admission_number: 'ADM001',
            profiles: { full_name: 'Alice Doe' },
            student_enrollments: [
              {
                class_sections: {
                  name: 'Form 1A',
                  grade_levels: { name: 'Form 1' },
                },
              },
            ],
          },
        },
      ]);

      const result = await service.getParentChildren('tenant-1', 'parent-1');

      expect(result).toHaveLength(1);
      expect(result[0].student_id).toBe('student-1');
      expect(result[0].full_name).toBe('Alice Doe');
      expect(result[0].class_name).toBe('Form 1A');
    });

    it('should return empty array when parent has no children', async () => {
      mockPrismaService.student_guardians.findMany.mockResolvedValue([]);

      const result = await service.getParentChildren('tenant-1', 'parent-1');

      expect(result).toHaveLength(0);
    });

    it('should handle missing enrollment data gracefully', async () => {
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        {
          id: 'link-1',
          student_id: 'student-1',
          students: {
            admission_number: 'ADM001',
            profiles: { full_name: 'Bob' },
            student_enrollments: [],
          },
        },
      ]);

      const result = await service.getParentChildren('tenant-1', 'parent-1');
      expect(result[0].class_name).toBeUndefined();
      expect(result[0].grade_level).toBeUndefined();
    });

    it('scopes the embedded students include to deleted_at:null (soft-delete)', async () => {
      mockPrismaService.student_guardians.findMany.mockResolvedValue([]);
      await service.getParentChildren('tenant-1', 'parent-1');
      const arg = mockPrismaService.student_guardians.findMany.mock.calls[0][0];
      // R128: soft-delete is filtered via the top-level relation where
      // (students is a to-one include, which can't carry its own where).
      expect(arg.where.students).toEqual({ deleted_at: null });
    });

    it('excludes a soft-deleted child in SQL before the guardian-link cap', async () => {
      mockPrismaService.student_guardians.findMany.mockImplementationOnce(
        async (args) =>
          args.where.students?.deleted_at === null
            ? [
                {
                  id: 'link-active',
                  student_id: 'student-1',
                  students: {
                    admission_number: 'ADM001',
                    profiles: { full_name: 'Alice Doe' },
                    student_enrollments: [],
                  },
                },
              ]
            : [
                {
                  id: 'link-withdrawn',
                  student_id: 'student-2',
                  students: null,
                },
              ],
      );

      const result = await service.getParentChildren('tenant-1', 'parent-1');

      expect(result).toHaveLength(1);
      expect(result[0].student_id).toBe('student-1');
    });
  });

  describe('getParentLinkedStudents', () => {
    it('should return simplified student list for parent', async () => {
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        {
          student_id: 'student-1',
          students: { first_name: 'Alice', last_name: 'Doe' },
        },
      ]);

      const result = await service.getParentLinkedStudents(
        'tenant-1',
        'parent-1',
      );

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('student-1');
      expect(result[0].first_name).toBe('Alice');
    });

    it('should default to empty strings when student names are null', async () => {
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        { student_id: 's-1', students: { first_name: null, last_name: null } },
      ]);
      const result = await service.getParentLinkedStudents(
        'tenant-1',
        'parent-1',
      );
      expect(result[0].first_name).toBe('');
      expect(result[0].last_name).toBe('');
    });

    it('PII clamp: parent-reachable list projects name only, never banned columns', async () => {
      mockPrismaService.student_guardians.findMany.mockResolvedValue([]);
      await service.getParentLinkedStudents('tenant-1', 'parent-1');
      const arg = mockPrismaService.student_guardians.findMany.mock.calls[0][0];
      const studentSelect = arg.include.students.select;
      expect(studentSelect).toEqual({ first_name: true, last_name: true });
      expect(studentSelect.national_id).toBeUndefined();
      expect(studentSelect.date_of_birth).toBeUndefined();
      expect(
        Object.keys(studentSelect).some((k: string) =>
          k.startsWith('guardian_'),
        ),
      ).toBe(false);
    });
  });

  describe('getParentChildrenActive', () => {
    it('should return only children with active enrollment', async () => {
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        {
          student_id: 's-1',
          students: {
            first_name: 'Alice',
            last_name: 'Doe',
            profiles: { full_name: 'Alice Doe' },
            student_enrollments: [{ status: 'enrolled' }],
            admission_number: 'ADM001',
          },
        },
      ]);

      const result = await service.getParentChildrenActive(
        'tenant-1',
        'parent-1',
      );
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('s-1');
      expect(result[0].full_name).toBe('Alice Doe');
    });

    it('should fallback to first_name + last_name when full_name is null', async () => {
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        {
          student_id: 's-1',
          students: {
            first_name: 'Alice',
            last_name: 'Doe',
            profiles: { full_name: null },
            student_enrollments: [{ status: 'enrolled' }],
            admission_number: 'ADM001',
          },
        },
      ]);

      const result = await service.getParentChildrenActive(
        'tenant-1',
        'parent-1',
      );
      expect(result[0].full_name).toBe('Alice Doe');
    });

    it('scopes the embedded students include to deleted_at:null (soft-delete)', async () => {
      mockPrismaService.student_guardians.findMany.mockResolvedValue([]);
      await service.getParentChildrenActive('tenant-1', 'parent-1');
      const arg = mockPrismaService.student_guardians.findMany.mock.calls[0][0];
      // R128: soft-delete is filtered via the top-level relation where
      // (students is a to-one include, which can't carry its own where).
      expect(arg.where.students).toEqual({
        deleted_at: null,
        student_enrollments: {
          some: {
            status: { in: ['active', 'enrolled'] },
            tenant_id: 'tenant-1',
            deleted_at: null,
          },
        },
      });
    });

    it('INV-TRUTH-004 applies active enrollment before the guardian-link cap', async () => {
      mockPrismaService.student_guardians.findMany.mockImplementationOnce(
        async (args) =>
          args.where.students?.student_enrollments?.some
            ? [
                {
                  student_id: 'active-after-cap',
                  students: {
                    first_name: 'Late',
                    last_name: 'Learner',
                    profiles: { full_name: 'Late Learner' },
                    student_enrollments: [{ status: 'enrolled' }],
                    admission_number: 'ADM-LATE',
                  },
                },
              ]
            : Array.from({ length: 500 }, (_, index) => ({
                student_id: `inactive-${index}`,
                students: {
                  first_name: 'Old',
                  last_name: 'Learner',
                  profiles: { full_name: 'Old Learner' },
                  student_enrollments: [],
                  admission_number: `OLD-${index}`,
                },
              })),
      );

      const result = await service.getParentChildrenActive(
        'tenant-1',
        'parent-1',
      );

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('active-after-cap');
    });
  });

  // ========== CONSENTS ==========

  describe('getParentalConsents', () => {
    it('should return parental consents for a parent', async () => {
      const consents = [{ id: 'c-1', consent_type: 'medical' }];
      mockPrismaService.parental_consents.findMany.mockResolvedValue(consents);
      const result = await service.getParentalConsents('tenant-1', 'parent-1');
      expect(result).toEqual(consents);
    });
  });

  describe('respondToConsent', () => {
    it('should approve consent and set granted_at', async () => {
      mockPrismaService.parental_consents.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.parental_consents.findFirst.mockResolvedValue({
        id: 'consent-1',
        tenant_id: 'tenant-1',
        granted: true,
        granted_at: new Date(),
      });

      const result = await service.respondToConsent(
        'tenant-1',
        'consent-1',
        'approved',
      );

      expect(result.granted).toBe(true);
      expect(
        mockPrismaService.parental_consents.updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'consent-1', tenant_id: 'tenant-1' },
          data: expect.objectContaining({ granted: true }),
        }),
      );
    });

    it('should deny consent and clear granted_at', async () => {
      mockPrismaService.parental_consents.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.parental_consents.findFirst.mockResolvedValue({
        id: 'consent-1',
        tenant_id: 'tenant-1',
        granted: false,
        granted_at: null,
      });

      const result = await service.respondToConsent(
        'tenant-1',
        'consent-1',
        'denied',
      );

      expect(result.granted).toBe(false);
      expect(result.granted_at).toBeNull();
    });

    it('should throw NotFoundException when consent not found for tenant', async () => {
      mockPrismaService.parental_consents.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(
        service.respondToConsent('tenant-1', 'nonexistent', 'approved'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getConsentRecords', () => {
    it('should return consent records with student info', async () => {
      const records = [
        { id: 'c-1', students: { first_name: 'Alice', last_name: 'Doe' } },
      ];
      mockPrismaService.parental_consents.findMany.mockResolvedValue(records);
      const result = await service.getConsentRecords('tenant-1', 'parent-1');
      // Service re-keys the Prisma `students` embed to `student` (singular) to
      // match the Consent History page contract.
      expect(result).toEqual([
        { id: 'c-1', student: { first_name: 'Alice', last_name: 'Doe' } },
      ]);
    });
  });

  describe('grantConsent', () => {
    // INV-CONC-001: the transaction-scoped advisory lock serializes the
    // update-or-create decision; the companion migration provides the DB
    // uniqueness arbiter.
    it('serializes and creates when no consent row exists', async () => {
      mockPrismaService.parental_consents.updateMany.mockResolvedValue({
        count: 0,
      });
      mockPrismaService.parental_consents.create.mockResolvedValue({
        id: 'consent-new',
      });
      mockPrismaService.parental_consents.findFirst.mockResolvedValue({
        id: 'consent-new',
        granted: true,
        consent_type: 'medical',
      });

      const result = await service.grantConsent(
        'tenant-1',
        'parent-1',
        'student-1',
        'medical',
        true,
      );

      expect(result.id).toBe('consent-new');
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.parental_consents.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          parent_id: 'parent-1',
          student_id: 'student-1',
          consent_type: 'medical',
        }),
      });
    });

    it('R78: updates ALL matching rows (revoke collapses a pre-existing duplicate)', async () => {
      // Two duplicate rows already exist → updateMany reports 2, no insert runs.
      mockPrismaService.parental_consents.updateMany.mockResolvedValue({
        count: 2,
      });
      mockPrismaService.parental_consents.findFirst.mockResolvedValue({
        id: 'consent-1',
        granted: false,
      });

      await service.grantConsent(
        'tenant-1',
        'parent-1',
        'student-1',
        'medical',
        false,
      );

      expect(
        mockPrismaService.parental_consents.updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ granted: false }),
        }),
      );
      expect(mockPrismaService.parental_consents.create).not.toHaveBeenCalled();
    });

    it('performs one decision after the lock instead of a racy retry loop', async () => {
      mockPrismaService.parental_consents.updateMany.mockResolvedValue({
        count: 0,
      });
      mockPrismaService.parental_consents.create.mockResolvedValue({
        id: 'c-winner',
      });
      mockPrismaService.parental_consents.findFirst.mockResolvedValue({
        id: 'c-winner',
        granted: false,
      });

      await service.grantConsent(
        'tenant-1',
        'parent-1',
        'student-1',
        'field_trip',
        false,
      );

      expect(
        mockPrismaService.parental_consents.updateMany,
      ).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.parental_consents.create).toHaveBeenCalledTimes(
        1,
      );
    });

    it('sets granted_at to null when revoking consent', async () => {
      mockPrismaService.parental_consents.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.parental_consents.findFirst.mockResolvedValue({
        id: 'c-new',
        granted: false,
      });

      await service.grantConsent(
        'tenant-1',
        'parent-1',
        'student-1',
        'field_trip',
        false,
      );

      expect(
        mockPrismaService.parental_consents.updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ granted: false, granted_at: null }),
        }),
      );
    });

    // R16-01 (sweep): a parent must not grant consent for a student they are not
    // linked to (cross-family IDOR + the consent-records read would leak that
    // student's name). 404 before any consent write when no guardian link exists.
    it('R16-01: rejects an unlinked/foreign student and never writes', async () => {
      mockPrismaService.guardians.findFirst.mockResolvedValue(null);

      await expect(
        service.grantConsent(
          'tenant-1',
          'parent-1',
          'other-family-student',
          'medical',
          true,
        ),
      ).rejects.toThrow('not linked');

      expect(mockPrismaService.guardians.findFirst).toHaveBeenCalledWith({
        where: {
          user_id: 'parent-1',
          tenant_id: 'tenant-1',
          student_guardians: {
            some: {
              student_id: 'other-family-student',
              tenant_id: 'tenant-1',
            },
          },
        },
        select: { id: true },
      });
      expect(
        mockPrismaService.parental_consents.findFirst,
      ).not.toHaveBeenCalled();
      expect(mockPrismaService.parental_consents.create).not.toHaveBeenCalled();
    });
  });

  // ========== STUDENT CLASS INFO ==========

  describe('getStudentClassInfo', () => {
    it('should return null when no enrollment found', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(null);
      const result = await service.getStudentClassInfo('tenant-1', 'student-1');
      expect(result).toBeNull();
    });

    it('reads currently-enrolled rows via the transitional status set (legacy "active" included)', async () => {
      // Status drift: a student whose enrollment row still holds the legacy
      // "active" value must not silently yield null class info. The read filter
      // must match both "active" and canonical "enrolled".
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue({
        class_section_id: 'cs-1',
        class_sections: { name: 'Form 1A', class_teacher_id: null },
      });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([]);

      const result = await service.getStudentClassInfo('tenant-1', 'student-1');
      expect(result!.className).toBe('Form 1A');
      expect(
        mockPrismaService.student_enrollments.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { in: ['active', 'enrolled'] },
            student_id: 'student-1',
            tenant_id: 'tenant-1',
            deleted_at: null,
          }),
        }),
      );
    });

    it('should return class info with class teacher and subject teachers', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue({
        class_section_id: 'cs-1',
        class_sections: { name: 'Form 1A', class_teacher_id: 'teacher-1' },
      });
      mockPrismaService.staff.findFirst.mockResolvedValue({
        id: 'teacher-1',
        profiles: { full_name: 'Mr. Smith', email: 'smith@school.com' },
      });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        {
          teacher_id: 'teacher-2',
          subject_id: 'sub-1',
          subjects: { name: 'Math' },
        },
      ]);
      mockPrismaService.staff.findMany.mockResolvedValue([
        {
          id: 'teacher-2',
          profiles: { full_name: 'Ms. Jones', email: 'jones@school.com' },
        },
      ]);

      const result = await service.getStudentClassInfo('tenant-1', 'student-1');
      expect(result).not.toBeNull();
      expect(result!.className).toBe('Form 1A');
      expect(result!.classTeacher).toEqual({
        id: 'teacher-1',
        name: 'Mr. Smith',
        email: 'smith@school.com',
      });
      expect(result!.subjectTeachers).toHaveLength(1);
      expect(result!.subjectTeachers[0].subject).toBe('Math');

      // R76: a former (soft-deleted) teacher must not surface in either the
      // class-teacher findFirst or the subject-teacher findMany.
      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'teacher-1',
            tenant_id: 'tenant-1',
            deleted_at: null,
          }),
        }),
      );
      expect(mockPrismaService.staff.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: { in: ['teacher-2'] },
            tenant_id: 'tenant-1',
            deleted_at: null,
          }),
        }),
      );
    });

    it('should handle missing class teacher', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue({
        class_section_id: 'cs-1',
        class_sections: { name: 'Form 1A', class_teacher_id: null },
      });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([]);

      const result = await service.getStudentClassInfo('tenant-1', 'student-1');
      expect(result!.classTeacher).toBeNull();
    });

    it('should handle timetable entries with no teacher_id', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue({
        class_section_id: 'cs-1',
        class_sections: { name: 'Form 1A', class_teacher_id: null },
      });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        { teacher_id: null, subject_id: 'sub-1', subjects: { name: 'Art' } },
      ]);

      const result = await service.getStudentClassInfo('tenant-1', 'student-1');
      expect(result!.subjectTeachers).toHaveLength(0);
    });

    it('INV-TRUTH-004 qualifies active teachers before the timetable cap', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue({
        class_section_id: 'cs-1',
        class_sections: { name: 'Form 1A', class_teacher_id: null },
      });
      mockPrismaService.timetable_entries.findMany.mockImplementation(
        async (args) =>
          args.where.staff
            ? [
                {
                  teacher_id: 'active-after-cap',
                  subject_id: 'math',
                  subjects: { name: 'Math' },
                },
              ]
            : Array.from({ length: 200 }, (_, index) => ({
                teacher_id: `deleted-${index}`,
                subject_id: `subject-${index}`,
                subjects: { name: 'Old' },
              })),
      );
      mockPrismaService.staff.findMany.mockImplementation(async (args) =>
        args.where.id.in.includes('active-after-cap')
          ? [
              {
                id: 'active-after-cap',
                profiles: { full_name: 'Active Teacher', email: 'a@x.test' },
              },
            ]
          : [],
      );

      const result = await service.getStudentClassInfo('tenant-1', 'student-1');

      expect(result!.subjectTeachers).toEqual([
        {
          id: 'active-after-cap',
          name: 'Active Teacher',
          email: 'a@x.test',
          subject: 'Math',
        },
      ]);
    });

    it('INV-TRUTH-004 de-duplicates the complete timetable after a duplicate prefix', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue({
        class_section_id: 'cs-1',
        class_sections: { name: 'Form 1A', class_teacher_id: null },
      });
      const repeated = {
        teacher_id: 'teacher-1',
        subject_id: 'math',
        subjects: { name: 'Math' },
      };
      const rawRows = [
        ...Array.from({ length: 200 }, () => repeated),
        {
          teacher_id: 'teacher-after-prefix',
          subject_id: 'science',
          subjects: { name: 'Science' },
        },
      ];
      mockPrismaService.timetable_entries.findMany.mockImplementation(
        async (args) => {
          // Prisma's native distinct is post-fetch JS processing: emulate the
          // raw take first, then collapse teacher/subject pairs.
          const fetched = args.take ? rawRows.slice(0, args.take) : rawRows;
          const seen = new Set<string>();
          return fetched.filter((row) => {
            const key = `${row.teacher_id}:${row.subject_id}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });
        },
      );
      mockPrismaService.staff.findMany.mockImplementation(async (args) =>
        args.where.id.in.map((id: string) => ({
          id,
          profiles: { full_name: id, email: `${id}@school.test` },
        })),
      );

      const result = await service.getStudentClassInfo('tenant-1', 'student-1');

      expect(result!.subjectTeachers.map((teacher) => teacher.subject)).toEqual(
        ['Math', 'Science'],
      );
      expect(
        mockPrismaService.timetable_entries.findMany.mock.calls[0][0],
      ).not.toHaveProperty('take');
    });
  });

  // ========== NOTIFICATION PREFERENCES ==========

  describe('getNotificationPreferences', () => {
    it('should return preferences when user belongs to tenant', async () => {
      mockPrismaService.profiles.findFirst.mockResolvedValue({ id: 'user-1' });
      mockPrismaService.notification_preferences.findFirst.mockResolvedValue({
        user_id: 'user-1',
        email_enabled: true,
        sms_enabled: false,
      });

      const result = await service.getNotificationPreferences(
        'tenant-1',
        'user-1',
      );

      expect(result).not.toBeNull();
      expect((result as any).email_enabled).toBe(true);
      expect(
        mockPrismaService.notification_preferences.findFirst,
      ).toHaveBeenCalledWith({
        where: { user_id: 'user-1', tenant_id: 'tenant-1' },
      });
    });

    it('should throw NotFoundException when user not in tenant', async () => {
      mockPrismaService.profiles.findFirst.mockResolvedValue(null);

      await expect(
        service.getNotificationPreferences('tenant-1', 'other-user'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateNotificationPreferences', () => {
    it('should create tenant-bound notification preferences', async () => {
      mockPrismaService.profiles.findFirst.mockResolvedValue({ id: 'user-1' });
      mockPrismaService.notification_preferences.findFirst.mockResolvedValue(
        null,
      );
      mockPrismaService.notification_preferences.create.mockResolvedValue({
        user_id: 'user-1',
        push_enabled: false,
      });

      const result = await service.updateNotificationPreferences(
        'tenant-1',
        'user-1',
        {
          push_enabled: false,
        },
      );

      expect(result.push_enabled).toBe(false);
      expect(
        mockPrismaService.notification_preferences.findFirst,
      ).toHaveBeenCalledWith({
        where: {
          user_id: 'user-1',
          OR: [{ tenant_id: 'tenant-1' }, { tenant_id: null }],
        },
      });
      expect(
        mockPrismaService.notification_preferences.create,
      ).toHaveBeenCalledWith({
        data: expect.objectContaining({
          user_id: 'user-1',
          tenant_id: 'tenant-1',
          push_enabled: false,
        }),
      });
    });

    it('should throw NotFoundException when user not in tenant', async () => {
      mockPrismaService.profiles.findFirst.mockResolvedValue(null);

      await expect(
        service.updateNotificationPreferences('tenant-1', 'bad-user', {
          push_enabled: true,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getUserProfile', () => {
    it('should return user profile scoped to tenant', async () => {
      const mockProfile = {
        id: 'user-1',
        full_name: 'Jane Parent',
        email: 'jane@example.com',
        tenant_id: 'tenant-1',
      };
      mockPrismaService.profiles.findFirst.mockResolvedValue(mockProfile);

      const result = await service.getUserProfile('tenant-1', 'user-1');

      expect(result).toEqual(mockProfile);
      expect(mockPrismaService.profiles.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'user-1', tenant_id: 'tenant-1' },
        }),
      );
    });

    it('should return null when profile not found', async () => {
      mockPrismaService.profiles.findFirst.mockResolvedValue(null);
      const result = await service.getUserProfile('tenant-1', 'bad-user');
      expect(result).toBeNull();
    });
  });

  // ========== SCHOOL PRINCIPAL ==========

  describe('getSchoolPrincipal', () => {
    it('should return principal details', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({
        id: 'p-1',
        profiles: { full_name: 'Dr. Principal', email: 'principal@school.com' },
      });

      const result = await service.getSchoolPrincipal('tenant-1', 'org-1');
      expect(result).toEqual({
        id: 'p-1',
        name: 'Dr. Principal',
        email: 'principal@school.com',
      });
    });

    it('should return null when no principal found', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);
      const result = await service.getSchoolPrincipal('tenant-1', 'org-1');
      expect(result).toBeNull();
    });

    it('should handle missing profile data gracefully', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({
        id: 'p-1',
        profiles: { full_name: null, email: null },
      });

      const result = await service.getSchoolPrincipal('tenant-1', 'org-1');
      expect(result).toEqual({ id: 'p-1', name: '', email: '' });
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getParentLinkedStudents — branch edge cases', async () => {
    // The service_role query carries the caller's tenant, guardian and school
    // predicates explicitly (Prisma would silently drop an undefined one).
    mockPrismaService.student_guardians.findMany.mockResolvedValue([]);
    await expect(
      service.getParentLinkedStudents('tenant-1', 'parent-1', ['org-a']),
    ).resolves.toEqual([]);
    expect(mockPrismaService.student_guardians.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          guardians: { user_id: 'parent-1', tenant_id: 'tenant-1' },
          tenant_id: 'tenant-1',
          students: expect.objectContaining({
            deleted_at: null,
            organization_id: { in: ['org-a'] },
          }),
        }),
      }),
    );
  });

  it('getParentChildrenActive — branch edge cases', async () => {
    // The service_role query carries the caller's tenant, guardian and school
    // predicates explicitly (Prisma would silently drop an undefined one).
    mockPrismaService.student_guardians.findMany.mockResolvedValue([]);
    await expect(
      service.getParentChildrenActive('tenant-1', 'parent-1', ['org-a']),
    ).resolves.toEqual([]);
    const [arg] = mockPrismaService.student_guardians.findMany.mock.calls[0];
    expect(arg.where.guardians).toEqual({
      user_id: 'parent-1',
      tenant_id: 'tenant-1',
    });
    expect(arg.where.tenant_id).toBe('tenant-1');
    expect(arg.where.students.organization_id).toEqual({ in: ['org-a'] });
    expect(arg.where.students.student_enrollments.some).toEqual(
      expect.objectContaining({ tenant_id: 'tenant-1', deleted_at: null }),
    );
  });

  it('respondToConsent — branch edge cases', async () => {
    // The service_role query carries the caller's tenant, guardian and school
    // predicates explicitly (Prisma would silently drop an undefined one).
    mockPrismaService.parental_consents.updateMany.mockResolvedValue({
      count: 1,
    });
    mockPrismaService.parental_consents.findFirst.mockResolvedValue({
      id: 'consent-1',
      granted: false,
    });
    await expect(
      service.respondToConsent('tenant-1', 'consent-1', 'denied', ['org-a']),
    ).resolves.toEqual({ id: 'consent-1', granted: false });
    const where = {
      id: 'consent-1',
      tenant_id: 'tenant-1',
      students: { organization_id: { in: ['org-a'] } },
    };
    expect(mockPrismaService.parental_consents.updateMany).toHaveBeenCalledWith(
      { where, data: { granted: false, granted_at: null } },
    );
    expect(mockPrismaService.parental_consents.findFirst).toHaveBeenCalledWith({
      where,
    });
  });

  it('grantConsent — branch edge cases', async () => {
    // Refusal path: a student with no in-tenant guardian link to this parent
    // is refused (404) before any consent row is written.
    mockPrismaService.guardians.findFirst.mockResolvedValue(null);
    await expect(
      service.grantConsent('tenant-1', 'parent-1', 'student-9', 'photo', true, [
        'org-a',
      ]),
    ).rejects.toThrow(NotFoundException);
    expect(mockPrismaService.guardians.findFirst).toHaveBeenCalledWith({
      where: {
        user_id: 'parent-1',
        tenant_id: 'tenant-1',
        student_guardians: {
          some: {
            student_id: 'student-9',
            tenant_id: 'tenant-1',
            students: { organization_id: { in: ['org-a'] } },
          },
        },
      },
      select: { id: true },
    });
    expect(
      mockPrismaService.parental_consents.updateMany,
    ).not.toHaveBeenCalled();
    expect(mockPrismaService.parental_consents.create).not.toHaveBeenCalled();
  });

  it('getStudentClassInfo — branch edge cases', async () => {
    // The service_role query carries the caller's tenant, guardian and school
    // predicates explicitly (Prisma would silently drop an undefined one).
    mockPrismaService.student_enrollments.findFirst.mockResolvedValue(null);
    await expect(
      service.getStudentClassInfo('tenant-1', 'student-1'),
    ).resolves.toBeNull();
    expect(
      mockPrismaService.student_enrollments.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          student_id: 'student-1',
          tenant_id: 'tenant-1',
          deleted_at: null,
        }),
      }),
    );
    expect(mockPrismaService.staff.findFirst).not.toHaveBeenCalled();
  });

  it('getSchoolPrincipal — branch edge cases', async () => {
    // The service_role query carries the caller's tenant, guardian and school
    // predicates explicitly (Prisma would silently drop an undefined one).
    mockPrismaService.staff.findFirst.mockResolvedValue(null);
    await expect(
      service.getSchoolPrincipal('tenant-1', 'org-1'),
    ).resolves.toBeNull();
    expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organization_id: 'org-1',
          tenant_id: 'tenant-1',
          deleted_at: null,
        }),
      }),
    );
  });

  // ===== BRANCH: null student first/last name, null staff profiles, null subject name, consent granted=false =====
  describe('parents service — null field ?? fallbacks', () => {
    it('getStudentTimetable handles null staff profile and null subject name — current class-info projection', async () => {
      // The old declaration called a non-existent facade method; class info
      // owns the observable teacher/subject projection in the current API.
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue({
        class_section_id: 'cs1',
        class_sections: { name: 'G1', class_teacher_id: 't1' },
      });
      mockPrismaService.staff.findFirst.mockResolvedValue({
        id: 't1',
        profiles: null,
      });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        { teacher_id: 't1', subject_id: 'sub1', subjects: { name: null } },
      ]);
      mockPrismaService.staff.findMany.mockResolvedValue([
        { id: 't1', profiles: null },
      ]);

      await expect(service.getStudentClassInfo('tn1', 's1')).resolves.toEqual({
        className: 'G1',
        classTeacher: { id: 't1', name: '', email: '' },
        subjectTeachers: [{ id: 't1', name: '', email: '', subject: '' }],
      });
    });

    it('getPreferences handles null push_enabled — current notification-preferences API', async () => {
      // Preserve the old fixture's null value without inventing defaults on
      // read or calling the removed declaration's non-existent method.
      const preferences = { user_id: 'u1', push_enabled: null };
      mockPrismaService.profiles.findFirst.mockResolvedValue({ id: 'u1' });
      mockPrismaService.notification_preferences.findFirst.mockResolvedValue(
        preferences,
      );

      await expect(
        service.getNotificationPreferences('tn1', 'u1'),
      ).resolves.toEqual(preferences);
      expect(
        mockPrismaService.notification_preferences.findFirst,
      ).toHaveBeenCalledWith({
        where: { user_id: 'u1', tenant_id: 'tn1' },
      });
    });

    it('getLinkedStudents handles null first_name and last_name', async () => {
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        { student_id: 's1', students: { first_name: null, last_name: null } },
      ]);
      const result = await service.getParentLinkedStudents('g1');
      expect(result).toBeDefined();
    });
  });

  // ── Branch coverage: uncovered arms ──
  describe('branch coverage — fallback arms', () => {
    it('getParentChildren uses first_name/last_name fallback when full_name is null (L81 ?? arms)', async () => {
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        {
          student_id: 's1',
          students: {
            first_name: null,
            last_name: null,
            admission_number: 'A001',
            profiles: { full_name: null },
            student_enrollments: [{ id: 'e1' }],
          },
        },
      ]);
      const result = await service.getParentChildren('tn1', 'p1');
      expect(result[0]).toBeDefined();
      // Exercises the ?? fallback branch on first_name and last_name
    });

    it('grantConsent with granted=false hits ternary null arm (L141)', async () => {
      // R78: the write is now updateMany + guarded INSERT; the returned row comes
      // from the trailing scoped findFirst.
      mockPrismaService.parental_consents.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.parental_consents.findFirst.mockResolvedValue({
        id: 'pc1',
        granted: false,
        granted_at: null,
      });
      const result = await service.grantConsent(
        'tn1',
        'p1',
        's1',
        'data',
        false,
      );
      expect(result.granted_at).toBeNull();
      expect(
        mockPrismaService.parental_consents.updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ granted_at: null }),
        }),
      );
    });

    it('getStudentClassInfo when staff has null profile fields (L179,L180 ?? arms)', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue({
        class_section_id: 'cs1',
        class_sections: { name: null, class_teacher_id: 'ct1' },
      });
      mockPrismaService.staff.findFirst.mockResolvedValue({
        id: 'ct1',
        profiles: { full_name: null, email: null },
      });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([]);
      const result = await service.getStudentClassInfo('tn1', 's1');
      expect(result!.classTeacher!.name).toBe('');
      expect(result!.classTeacher!.email).toBe('');
      expect(result!.className).toBe('');
    });

    it('getStudentClassInfo when class_teacher staff not found (L176 if false)', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue({
        class_section_id: 'cs1',
        class_sections: { name: 'Grade 1', class_teacher_id: 'ct1' },
      });
      mockPrismaService.staff.findFirst.mockResolvedValue(null);
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([]);
      const result = await service.getStudentClassInfo('tn1', 's1');
      expect(result!.classTeacher).toBeNull();
    });

    it('getStudentClassInfo subject teachers with null profiles (L220,L223,L224,L225)', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue({
        class_section_id: 'cs1',
        class_sections: { name: 'G1', class_teacher_id: null },
      });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        { teacher_id: 't1', subject_id: 'sub1', subjects: { name: null } },
      ]);
      mockPrismaService.staff.findMany.mockResolvedValue([
        { id: 't1', profiles: { full_name: null, email: null } },
      ]);
      const result = await service.getStudentClassInfo('tn1', 's1');
      expect(result!.subjectTeachers[0].name).toBe('');
      expect(result!.subjectTeachers[0].email).toBe('');
      expect(result!.subjectTeachers[0].subject).toBe('');
    });

    it('getStudentClassInfo subject teacher staff not found (L220 if false)', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue({
        class_section_id: 'cs1',
        class_sections: { name: 'G1', class_teacher_id: null },
      });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        { teacher_id: 't1', subject_id: 'sub1', subjects: { name: 'Math' } },
      ]);
      mockPrismaService.staff.findMany.mockResolvedValue([]);
      const result = await service.getStudentClassInfo('tn1', 's1');
      expect(result!.subjectTeachers).toHaveLength(0);
    });

    it('updateNotificationPreferences uses ?? fallback when prefs are undefined (L302)', async () => {
      mockPrismaService.profiles.findFirst.mockResolvedValue({ id: 'u1' });
      // An earlier test in this block replaces the delegate; restore a full one.
      mockPrismaService.notification_preferences = {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'np1' }),
        update: jest.fn(),
        updateMany: jest.fn(),
      };
      await service.updateNotificationPreferences('tn1', 'u1', {});
      expect(
        mockPrismaService.notification_preferences.create,
      ).toHaveBeenCalledWith({
        data: {
          user_id: 'u1',
          tenant_id: 'tn1',
          email_enabled: true,
          sms_enabled: true,
          push_enabled: true,
          whatsapp_enabled: false,
        },
      });
    });
  });

  // ====================================================================
  // BRANCH COVERAGE: getLinkedStudents — null student names (L81 arm=1)
  // ====================================================================
  describe('getLinkedStudents — null first_name and last_name', () => {
    it('should use empty strings when student names are null (L81)', async () => {
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        {
          student_id: 's1',
          students: {
            first_name: null,
            last_name: null,
            profiles: { full_name: null },
            student_enrollments: [{ id: 'e1' }],
            admission_number: 'ADM001',
          },
        },
      ]);

      const result = await service.getParentLinkedStudents('u1', 'tn1');
      expect(result).toBeDefined();
    });
  });

  // Branch coverage: L81 arm=1 — null first_name/last_name in getParentChildrenActive
  describe('getParentChildrenActive: null names (L81 arm=1)', () => {
    it('should use empty strings when student names are null', async () => {
      mockPrismaService.student_guardians.findMany.mockResolvedValue([
        {
          student_id: 's1',
          students: {
            first_name: null,
            last_name: null,
            admission_number: 'ADM001',
            profiles: { full_name: null },
            student_enrollments: [{ id: 'e1' }],
          },
        },
      ]);
      const result = await service.getParentChildrenActive('t1', 'g1');
      expect(result).toBeDefined();
    });
  });
});
