import { wireInput } from '../../../test/wire-input';
import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrePrimaryService } from './pre-primary.service';
import { PrePrimaryAssessmentsService } from './pre-primary-assessments.service';
import { PrePrimaryMilestonesService } from './pre-primary-milestones.service';
import { PrePrimaryLogsService } from './pre-primary-logs.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('PrePrimaryService', () => {
  let service: PrePrimaryService;

  const mockPrismaService = {
    // SEC-F8-SIB: default caller is tenant-wide staff (role row, no school).
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    // getStats' 30-day window resolves the tenant timezone via
    // startOfTenantLocalDay → prisma.tenants.findUnique.
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
    },
    activity_assessments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    developmental_milestones: {
      findMany: jest.fn(),
      // R75: the cross-tenant FK guard validates milestone_id in-tenant.
      findFirst: jest.fn().mockResolvedValue({ id: 'm1', tenant_id: 't1' }),
      create: jest.fn(),
      update: jest.fn(),
    },
    daily_reports: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    feeding_logs: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    nap_logs: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    toilet_logs: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    profiles: {
      findUnique: jest.fn(),
    },
    students: {
      findFirst: jest.fn(),
    },
    staff: {
      findFirst: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PrePrimaryService,
        PrePrimaryAssessmentsService,
        PrePrimaryMilestonesService,
        PrePrimaryLogsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<PrePrimaryService>(PrePrimaryService);
    // R16-01: every pre-primary write now asserts the body student_id is the
    // caller's tenant via students.findFirst. Re-establish fresh student/staff
    // mocks each run (some tests reassign these objects) and default to an
    // in-tenant student so existing happy paths pass; FK-guard tests override.
    (mockPrismaService as any).students = {
      findFirst: jest.fn().mockResolvedValue({ id: 's-1' }),
      findMany: jest.fn().mockResolvedValue([{ id: 's-1' }]),
    };
    (mockPrismaService as any).staff = {
      findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }),
    };
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('should throw if user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(service.findAll('user-1')).rejects.toThrow();
    });

    it('should return activity assessments scoped by tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.activity_assessments.findMany.mockResolvedValue([
        { id: '1', student_id: 's-1' },
      ]);

      const result = await service.findAll('user-1');

      expect(result).toHaveLength(1);
    });

    it('should filter by studentId when provided', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.activity_assessments.findMany.mockResolvedValue([]);

      await service.findAll('user-1', 's-1');

      expect(
        mockPrismaService.activity_assessments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ student_id: 's-1' }),
        }),
      );
    });

    it('clamps the assessor profile to id+full_name (no email/phone/consents)', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.activity_assessments.findMany.mockResolvedValue([]);

      await service.findAll('user-1');

      const arg =
        mockPrismaService.activity_assessments.findMany.mock.calls[0][0];
      const profilesInc = arg.include.profiles;
      expect(profilesInc).toEqual({ select: { id: true, full_name: true } });
      for (const banned of ['email', 'phone', 'consents']) {
        expect(profilesInc.select[banned]).toBeUndefined();
      }
    });
  });

  // =========================================================================
  // create
  // =========================================================================
  describe('create', () => {
    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(service.create('user-1', {} as any)).rejects.toThrow(
        'Tenant not found',
      );
    });

    // Persists the REAL structured columns (activity_name, engagement_level,
    // skill_demonstrated, observations) — NOT the old wrong mapping that stuffed
    // notes->observations and score->engagement_level.
    it('should persist the structured activity-assessment columns', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.activity_assessments.create.mockResolvedValue({
        id: 'aa1',
      });

      const result = await service.create('user-1', {
        student_id: 's-1',
        activity_type: 'play',
        activity_name: 'Block Tower',
        engagement_level: 'high',
        skill_demonstrated: ['Problem Solving', 'Fine Motor'],
        observations: 'Built a six-block tower unassisted.',
        assessment_date: '2024-06-15',
      } as any);

      expect(result.id).toBe('aa1');
      expect(
        mockPrismaService.activity_assessments.create,
      ).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          assessed_by: 'user-1',
          student_id: 's-1',
          activity_type: 'play',
          activity_name: 'Block Tower',
          engagement_level: 'high',
          skill_demonstrated: ['Problem Solving', 'Fine Motor'],
          observations: 'Built a six-block tower unassisted.',
          assessment_date: expect.any(Date),
        }),
      });
    });

    // assessed_by is server-derived from the JWT (userId), never the client body.
    it('derives assessed_by from the JWT, never a client-sent value', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.activity_assessments.create.mockResolvedValue({
        id: 'aa1',
      });

      await service.create('jwt-user', {
        student_id: 's-1',
        activity_type: 'art',
        // A spoofed assessed_by must be ignored by the service.
        assessed_by: 'attacker-id',
      } as any);

      const callArg =
        mockPrismaService.activity_assessments.create.mock.calls[0][0];
      expect(callArg.data.assessed_by).toBe('jwt-user');
    });

    // activity_name is NOT NULL — fall back to activity_type when omitted, and
    // skill_demonstrated (NOT NULL String[]) defaults to an empty array.
    it('falls back activity_name to activity_type and defaults skill_demonstrated to []', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.activity_assessments.create.mockResolvedValue({
        id: 'aa1',
      });

      await service.create('user-1', {
        student_id: 's-1',
        activity_type: 'art',
      } as any);

      expect(
        mockPrismaService.activity_assessments.create,
      ).toHaveBeenCalledWith({
        data: expect.objectContaining({
          activity_name: 'art',
          skill_demonstrated: [],
          engagement_level: null,
          observations: null,
          assessment_date: expect.any(Date),
        }),
      });
    });

    // R16-01: a tenant-A teacher must not be able to stamp an assessment row in
    // their tenant against a tenant-B student_id (the findAll include join would
    // then leak that student's PII back to tenant A).
    it('R16-01: throws NotFound and never creates for a foreign-tenant student_id', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      // Student not in caller's tenant -> tenant-scoped findFirst returns null.
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(
        service.create('user-1', {
          student_id: 'foreign-student',
          activity_type: 'play',
        } as any),
      ).rejects.toThrow('not found');

      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'foreign-student',
          tenant_id: 'tenant-1',
          deleted_at: null,
        },
        select: { id: true },
      });
      expect(
        mockPrismaService.activity_assessments.create,
      ).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // getStats
  // =========================================================================
  describe('getStats', () => {
    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(service.getStats('user-1')).rejects.toThrow(
        'Tenant not found',
      );
    });

    it('should return stats', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      (mockPrismaService.activity_assessments as any).count = jest
        .fn()
        .mockResolvedValueOnce(50) // total
        .mockResolvedValueOnce(20) // recent
        .mockResolvedValueOnce(4) // today
        .mockResolvedValueOnce(31); // high engagement

      const result = await service.getStats('user-1');

      expect(result.totalAssessments).toBe(50);
      expect(result.recentActivity).toBe(20);
      expect(result.todayActivities).toBe(4);
      expect(result.highEngagement).toBe(31);
      expect(result).not.toHaveProperty('averageEngagement');
      expect(result).not.toHaveProperty('mostassessedActivity');
    });
  });

  // =========================================================================
  // getDailyReportStats
  // =========================================================================
  describe('getDailyReportStats', () => {
    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(service.getDailyReportStats('user-1')).rejects.toThrow(
        'Tenant not found',
      );
    });

    it('should return the completed count for the tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      const count = jest.fn().mockResolvedValue(7);
      (mockPrismaService as any).daily_activity_reports = { count };

      const result = await service.getDailyReportStats('user-1', '2024-06-15');

      expect(result).toEqual({ completed: 7 });
      expect(count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 'tenant-1',
            report_date: expect.any(Date),
          }),
        }),
      );
    });

    it('should omit the date filter when no date is provided', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      const count = jest.fn().mockResolvedValue(0);
      (mockPrismaService as any).daily_activity_reports = { count };

      const result = await service.getDailyReportStats('user-1');

      expect(result).toEqual({ completed: 0 });
      expect(count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', report_date: undefined },
        }),
      );
    });
  });

  // =========================================================================
  // getActiveStudents
  // =========================================================================
  describe('getActiveStudents', () => {
    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(service.getActiveStudents('user-1')).rejects.toThrow(
        'Tenant not found',
      );
    });

    it('should return students for tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      (mockPrismaService as any).students = {
        findMany: jest.fn().mockResolvedValue([{ id: 's1' }]),
      };

      const result = await service.getActiveStudents('user-1');

      expect(result).toHaveLength(1);
    });

    it('should exclude soft-deleted students from the active list', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      const findMany = jest.fn().mockResolvedValue([{ id: 's1' }]);
      (mockPrismaService as any).students = { findMany };

      await service.getActiveStudents('user-1');

      expect(findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', deleted_at: null },
        }),
      );
    });

    it('clamps the roster to identity fields (no full students/PII include)', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      const findMany = jest.fn().mockResolvedValue([{ id: 's1' }]);
      (mockPrismaService as any).students = { findMany };

      await service.getActiveStudents('user-1');

      const arg = findMany.mock.calls[0][0];
      expect(arg.include).toBeUndefined();
      expect(arg.select).toEqual(
        expect.objectContaining({
          id: true,
          first_name: true,
          last_name: true,
          admission_number: true,
          profiles: { select: { full_name: true } },
        }),
      );
      expect(arg.select).not.toHaveProperty('date_of_birth');
      expect(arg.select).not.toHaveProperty('national_id');
    });
  });

  // =========================================================================
  // Milestones
  // =========================================================================
  describe('getMilestones', () => {
    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(service.getMilestones('user-1')).rejects.toThrow(
        'Tenant not found',
      );
    });

    it('should return milestones for tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.developmental_milestones.findMany.mockResolvedValue([
        { id: 'm1', domain: 'motor' },
      ]);

      const result = await service.getMilestones('user-1');

      expect(result).toHaveLength(1);
    });

    it('should filter by domain', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.developmental_milestones.findMany.mockResolvedValue([]);

      await service.getMilestones('user-1', 'cognitive');

      expect(
        mockPrismaService.developmental_milestones.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ domain: 'cognitive' }),
        }),
      );
    });
  });

  describe('getMilestoneProgress', () => {
    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(
        service.getMilestoneProgress('user-1', 's-1'),
      ).rejects.toThrow('Tenant not found');
    });

    it('should return milestone progress for student', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      (mockPrismaService as any).child_milestone_progress = {
        findMany: jest.fn().mockResolvedValue([{ id: 'mp1' }]),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      };

      const result = await service.getMilestoneProgress('user-1', 's-1');

      expect(result).toHaveLength(1);
    });
  });

  describe('recordMilestoneProgress', () => {
    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(
        service.recordMilestoneProgress('user-1', {
          student_id: 's-1',
          milestone_id: 'm-1',
          status: 'emerging',
        } as any),
      ).rejects.toThrow('Tenant not found');
    });

    it('should update existing milestone progress', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      (mockPrismaService as any).staff = {
        findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }),
      };
      // R5-22: recordMilestoneProgress now validates the body student_id is in
      // the caller's tenant before any write, and reads the existing row via
      // tenant-scoped findFirst (was the composite-key findUnique).
      (mockPrismaService as any).students = {
        findFirst: jest.fn().mockResolvedValue({ id: 's-1' }),
      };
      (mockPrismaService as any).child_milestone_progress = {
        findFirst: jest.fn().mockResolvedValue({ id: 'mp1' }),
        update: jest.fn().mockResolvedValue({ id: 'mp1', status: 'achieved' }),
        create: jest.fn(),
        findMany: jest.fn(),
      };

      const result = await service.recordMilestoneProgress('user-1', {
        student_id: 's-1',
        milestone_id: 'm-1',
        status: 'achieved',
        notes: 'Great progress',
      } as any);

      expect(result.status).toBe('achieved');
      expect(
        (mockPrismaService as any).child_milestone_progress.update,
      ).toHaveBeenCalled();
      expect(
        (mockPrismaService as any).child_milestone_progress.create,
      ).not.toHaveBeenCalled();
    });

    it('should create new milestone progress when none exists', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      (mockPrismaService as any).staff = {
        findFirst: jest.fn().mockResolvedValue(null), // no staff found, fallback to userId
      };
      // R5-22: student-ownership validation + tenant-scoped findFirst lookup.
      (mockPrismaService as any).students = {
        findFirst: jest.fn().mockResolvedValue({ id: 's-1' }),
      };
      (mockPrismaService as any).child_milestone_progress = {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest
          .fn()
          .mockResolvedValue({ id: 'mp-new', status: 'emerging' }),
        update: jest.fn(),
        findMany: jest.fn(),
      };

      const result = await service.recordMilestoneProgress('user-1', {
        student_id: 's-1',
        milestone_id: 'm-1',
        status: 'emerging',
      } as any);

      expect(result.status).toBe('emerging');
      expect(
        (mockPrismaService as any).child_milestone_progress.create,
      ).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          // No staff row for this caller → assessed_by is null (was a buggy
          // userId fallback that FK-violated against staff.id).
          assessed_by: null,
          student_id: 's-1',
          milestone_id: 'm-1',
          status: 'emerging',
        }),
      });
    });
  });

  // =========================================================================
  // Daily Reports
  // =========================================================================
  describe('getDailyReports', () => {
    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(service.getDailyReports('user-1')).rejects.toThrow(
        'Tenant not found',
      );
    });

    it('should return daily reports', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      (mockPrismaService as any).daily_activity_reports = {
        findMany: jest.fn().mockResolvedValue([{ id: 'dr1' }]),
        create: jest.fn(),
      };

      const result = await service.getDailyReports('user-1');

      expect(result).toHaveLength(1);
    });

    it('should filter by studentId and date', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      (mockPrismaService as any).daily_activity_reports = {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
      };

      await service.getDailyReports('user-1', 's-1', '2024-06-15');

      expect(
        (mockPrismaService as any).daily_activity_reports.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            student_id: 's-1',
            report_date: expect.any(Date),
          }),
        }),
      );
    });
  });

  describe('createDailyReport', () => {
    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(
        service.createDailyReport('user-1', {
          student_id: 's-1',
          report_date: '2024-06-15',
        } as any),
      ).rejects.toThrow('Tenant not found');
    });

    it('should create daily report with all fields', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      (mockPrismaService as any).staff = {
        findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }),
      };
      (mockPrismaService as any).daily_activity_reports = {
        findMany: jest.fn(),
        create: jest.fn().mockResolvedValue({ id: 'dr1' }),
      };

      const result = await service.createDailyReport('user-1', {
        student_id: 's-1',
        report_date: '2024-06-15',
        mood: 'happy',
        activities_summary: 'Painting',
        learning_highlights: 'Learned colors',
        areas_to_work_on: 'Fine motor',
        bathroom_notes: 'Good',
        nap_summary: 'Slept well',
        meal_summary: 'Ate all',
        teacher_notes: 'Great day',
        sent_to_parent: true,
      } as any);

      expect(result.id).toBe('dr1');
      expect((mockPrismaService as any).staff.findFirst).toHaveBeenCalledWith({
        where: { user_id: 'user-1', tenant_id: 'tenant-1' },
      });
      expect(
        (mockPrismaService as any).daily_activity_reports.create,
      ).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          student_id: 's-1',
          mood: 'happy',
          created_by: 'staff-1',
          sent_to_parent: true,
        }),
      });
    });
  });

  // =========================================================================
  // Feeding Logs
  // =========================================================================
  describe('recordFeedingLog', () => {
    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(
        service.recordFeedingLog('user-1', {} as any),
      ).rejects.toThrow('Tenant not found');
    });

    it('should create feeding log', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      (mockPrismaService as any).staff = {
        findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }),
      };
      mockPrismaService.feeding_logs.create.mockResolvedValue({ id: 'fl1' });

      const result = await service.recordFeedingLog('user-1', {
        student_id: 's-1',
        log_date: '2024-06-15',
        feeding_time: '2024-06-15T12:30:00.000Z',
        meal_type: 'lunch',
        food_items: 'rice and beans',
        amount_eaten: 'all',
      } as any);

      expect(result.id).toBe('fl1');
      expect(mockPrismaService.feeding_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          student_id: 's-1',
          meal_type: 'lunch',
          // R2-sweep: meal_time + food_items were silently dropped on write.
          meal_time: new Date('2024-06-15T12:30:00.000Z'),
          ate_amount: 'all',
          food_items: 'rice and beans',
          recorded_by: 'staff-1',
        }),
      });
    });
  });

  describe('getFeedingLogs', () => {
    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(service.getFeedingLogs('user-1', 's-1')).rejects.toThrow(
        'Tenant not found',
      );
    });

    it('should return feeding logs for student', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.feeding_logs.findMany.mockResolvedValue([
        { id: 'fl1' },
      ]);

      const result = await service.getFeedingLogs('user-1', 's-1');

      expect(result).toHaveLength(1);
    });
  });

  // =========================================================================
  // Nap Logs
  // =========================================================================
  describe('recordNapLog', () => {
    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(service.recordNapLog('user-1', {} as any)).rejects.toThrow(
        'Tenant not found',
      );
    });

    it('should create nap log with end_time', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      (mockPrismaService as any).staff = {
        findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }),
      };
      mockPrismaService.nap_logs.create.mockResolvedValue({ id: 'nl1' });

      const result = await service.recordNapLog('user-1', {
        student_id: 's-1',
        log_date: '2024-06-15',
        start_time: '13:00',
        end_time: '14:30',
        duration_minutes: 90,
        notes: 'Slept well',
      } as any);

      expect(result.id).toBe('nl1');
      expect(mockPrismaService.nap_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          student_id: 's-1',
          nap_start: expect.any(Date),
          nap_end: expect.any(Date),
          duration_minutes: 90,
          notes: 'Slept well',
          recorded_by: 'staff-1',
        }),
      });
    });

    it('should handle missing end_time and duration', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      (mockPrismaService as any).staff = {
        findFirst: jest.fn().mockResolvedValue(null),
      };
      mockPrismaService.nap_logs.create.mockResolvedValue({ id: 'nl1' });

      await service.recordNapLog('user-1', {
        student_id: 's-1',
        log_date: '2024-06-15',
        start_time: '13:00',
      } as any);

      expect(mockPrismaService.nap_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          nap_end: null,
          duration_minutes: null,
          recorded_by: null, // staff-less: nullable FK, NOT the auth id
        }),
      });
    });
  });

  describe('getNapLogs', () => {
    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(service.getNapLogs('user-1', 's-1')).rejects.toThrow(
        'Tenant not found',
      );
    });

    it('should return tenant-scoped nap logs for student', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.nap_logs.findMany.mockResolvedValue([{ id: 'nl1' }]);

      const result = await service.getNapLogs('user-1', 's-1');

      expect(result).toHaveLength(1);
      expect(mockPrismaService.nap_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 'tenant-1',
            student_id: 's-1',
          }),
        }),
      );
    });

    it('should filter by log_date when a date is supplied', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.nap_logs.findMany.mockResolvedValue([]);

      await service.getNapLogs('user-1', 's-1', '2024-06-15');

      const arg = mockPrismaService.nap_logs.findMany.mock.calls[0][0];
      expect(arg.where.log_date).toBeInstanceOf(Date);
    });
  });

  // =========================================================================
  // Toilet Logs
  // =========================================================================
  describe('recordToiletLog', () => {
    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(
        service.recordToiletLog('user-1', {} as any),
      ).rejects.toThrow('Tenant not found');
    });

    // R16-01: the toilet-log create writes a client-supplied student_id; a
    // foreign-tenant id must 404 before any write (mirrors the other 4 log/create
    // methods in this module hardened in the same round).
    it('R16-01: throws NotFound and never creates for a foreign-tenant student_id', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.students.findFirst.mockResolvedValue(null);
      (mockPrismaService as any).toilet_training_logs = {
        findMany: jest.fn(),
        create: jest.fn(),
      };

      await expect(
        service.recordToiletLog('user-1', {
          student_id: 'foreign-student',
          log_date: '2024-06-15',
          log_time: '10:30',
          event_type: 'success',
        } as any),
      ).rejects.toThrow('not found');

      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'foreign-student',
          tenant_id: 'tenant-1',
          deleted_at: null,
        },
        select: { id: true },
      });
      expect(
        (mockPrismaService as any).toilet_training_logs.create,
      ).not.toHaveBeenCalled();
    });

    it('should create toilet log with success type', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      (mockPrismaService as any).staff = {
        findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }),
      };
      (mockPrismaService as any).toilet_training_logs = {
        findMany: jest.fn(),
        create: jest.fn().mockResolvedValue({ id: 'tl1' }),
      };

      const result = await service.recordToiletLog('user-1', {
        student_id: 's-1',
        log_date: '2024-06-15',
        log_time: '10:30',
        event_type: 'success',
        initiated_by: 'child',
        notes: 'Self-initiated',
      } as any);

      expect(result.id).toBe('tl1');
      expect(
        (mockPrismaService as any).toilet_training_logs.create,
      ).toHaveBeenCalledWith({
        data: expect.objectContaining({
          type: 'success',
          success: true,
          prompted: false, // initiated_by !== 'caregiver'
          recorded_by: 'staff-1',
        }),
      });
    });

    it('should set prompted true when initiated by caregiver', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      (mockPrismaService as any).staff = {
        findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }),
      };
      (mockPrismaService as any).toilet_training_logs = {
        findMany: jest.fn(),
        create: jest.fn().mockResolvedValue({ id: 'tl1' }),
      };

      await service.recordToiletLog('user-1', {
        student_id: 's-1',
        log_date: '2024-06-15',
        log_time: '10:30',
        event_type: 'accident',
        initiated_by: 'caregiver',
      } as any);

      expect(
        (mockPrismaService as any).toilet_training_logs.create,
      ).toHaveBeenCalledWith({
        data: expect.objectContaining({
          type: 'accident',
          success: false,
          prompted: true,
        }),
      });
    });
  });

  describe('getToiletLogs', () => {
    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(service.getToiletLogs('user-1', 's-1')).rejects.toThrow(
        'Tenant not found',
      );
    });

    it('should return toilet logs without date filter', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      (mockPrismaService as any).toilet_training_logs = {
        findMany: jest.fn().mockResolvedValue([{ id: 'tl1' }]),
        create: jest.fn(),
      };

      const result = await service.getToiletLogs('user-1', 's-1');

      expect(result).toHaveLength(1);
    });

    it('should filter by date range', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      (mockPrismaService as any).toilet_training_logs = {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
      };

      await service.getToiletLogs('user-1', 's-1', '2024-01-01', '2024-12-31');

      expect(
        (mockPrismaService as any).toilet_training_logs.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            log_date: expect.objectContaining({
              gte: expect.any(Date),
              lte: expect.any(Date),
            }),
          }),
        }),
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getMilestones reads only the caller tenant milestones, capped at 100', async () => {
    mockPrismaService.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-1',
    });
    mockPrismaService.developmental_milestones.findMany.mockResolvedValue([]);
    const result = await service.getMilestones('user-1');
    expect(result).toEqual([]);
    expect(
      mockPrismaService.developmental_milestones.findMany,
    ).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-1', domain: undefined },
      orderBy: { age_range_months_min: 'asc' },
      take: 100,
    });
  });

  it('getDailyReports without a resolvable caller is refused (caller organization scope)', async () => {
    const error = await Promise.resolve()
      .then(() => service.getDailyReports())
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(error).toMatchObject({
      message: 'Cannot resolve the caller organization scope',
    });
    expect(mockPrismaService.profiles.findUnique.mock.calls).toEqual([
      [{ where: { id: undefined } }],
    ]);
  });

  it('getToiletLogs without a resolvable caller is refused (caller organization scope)', async () => {
    const error = await Promise.resolve()
      .then(() => service.getToiletLogs())
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(error).toMatchObject({
      message: 'Cannot resolve the caller organization scope',
    });
    expect(mockPrismaService.profiles.findUnique.mock.calls).toEqual([
      [{ where: { id: undefined } }],
    ]);
  });

  describe('restored omitted-argument calls', () => {
    it('getMilestones forwards an omitted caller lookup and returns its tenant milestones', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      const milestones = [{ id: 'milestone-1' }];
      mockPrismaService.developmental_milestones.findMany.mockResolvedValue(
        milestones,
      );

      await expect(
        Reflect.apply(service.getMilestones, service, []),
      ).resolves.toEqual(milestones);
      expect(mockPrismaService.profiles.findUnique).toHaveBeenCalledWith({
        where: { id: undefined },
      });
      expect(
        mockPrismaService.developmental_milestones.findMany,
      ).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', domain: undefined },
        orderBy: { age_range_months_min: 'asc' },
        take: 100,
      });
    });

    it.each([
      'recordMilestoneProgress',
      'createDailyReport',
      'recordFeedingLog',
      'recordNapLog',
      'recordToiletLog',
    ] as const)(
      '%s rejects an omitted body without writing',
      async (method) => {
        mockPrismaService.profiles.findUnique.mockResolvedValue({
          tenant_id: 'tenant-1',
        });
        const progress = { create: jest.fn(), update: jest.fn() };
        const reports = { create: jest.fn() };
        const toilet = { create: jest.fn() };
        Object.assign(mockPrismaService, {
          child_milestone_progress: progress,
          daily_activity_reports: reports,
          toilet_training_logs: toilet,
        });

        await expect(
          Reflect.apply(service[method], service, []),
        ).rejects.toThrow(TypeError);
        expect(mockPrismaService.students.findFirst).not.toHaveBeenCalled();
        expect(progress.create).not.toHaveBeenCalled();
        expect(progress.update).not.toHaveBeenCalled();
        expect(reports.create).not.toHaveBeenCalled();
        expect(mockPrismaService.feeding_logs.create).not.toHaveBeenCalled();
        expect(mockPrismaService.nap_logs.create).not.toHaveBeenCalled();
        expect(toilet.create).not.toHaveBeenCalled();
      },
    );
  });

  // ── Branch coverage: uncovered arms ──
  describe('branch coverage — fallback arms', () => {
    it('createDailyReport with staff=null stores created_by null and empty summaries', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tn1',
      });
      (mockPrismaService as any).staff = {
        findFirst: jest.fn().mockResolvedValue(null),
      };
      const reportCreate = jest.fn().mockResolvedValue({ id: 'dr-1' });
      Object.assign(mockPrismaService, {
        daily_activity_reports: {
          create: reportCreate,
        },
      });

      await service.createDailyReport(
        'u1',
        wireInput({
          student_id: 's1',
          report_date: '2026-04-01',
          activities_summary: null,
          meal_summary: null,
          sent_to_parent: null,
        }),
      );

      expect(reportCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tn1',
          student_id: 's1',
          activities: [],
          meals_eaten: {},
          sent_to_parent: false,
          created_by: null,
        }),
      });
    });
  });

  // ====================================================================
  // BRANCH COVERAGE: recordFeedingLog / recordToiletLog — staffId null
  // staff?.id ?? null — staff is null → nullable FK stays null (no FK violation)
  // ====================================================================
  describe('feeding/toilet log — staffId null when no staff row', () => {
    it('should use null when staff not found for feeding log', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tn1',
      });
      (mockPrismaService as any).staff = {
        findFirst: jest.fn().mockResolvedValue(null),
      };
      mockPrismaService.feeding_logs.create.mockResolvedValue({ id: 'fl-1' });

      await service.recordFeedingLog('u1', {
        student_id: 's1',
        log_date: '2026-04-01',
        feeding_time: '2026-04-01T08:00:00.000Z',
        meal_type: 'lunch',
        amount_eaten: 'all',
      } as any);

      expect(mockPrismaService.feeding_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          recorded_by: null, // staff-less: nullable FK, NOT the auth id
          // food_items omitted → null fallback arm.
          food_items: null,
        }),
      });
    });

    it('should use null when staff not found for toilet log', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tn1',
      });
      (mockPrismaService as any).staff = {
        findFirst: jest.fn().mockResolvedValue(null),
      };
      const toiletCreate = jest.fn().mockResolvedValue({ id: 'tl-1' });
      (mockPrismaService as any).toilet_training_logs = {
        create: toiletCreate,
      };

      const result = await service.recordToiletLog(
        'u1',
        wireInput({
          student_id: 's1',
          log_date: '2026-04-01',
          log_time: '2026-04-01T10:00:00.000Z',
          event_type: 'success',
          initiated_by: 'child',
          notes: '',
        }),
      );

      expect(result).toEqual({ id: 'tl-1' });
      expect(toiletCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tn1',
          student_id: 's1',
          success: true,
          prompted: false,
          recorded_by: null, // staff-less: nullable FK, NOT the auth id
        }),
      });
    });
  });

  // Branch coverage: L180/196 arm=0 — observed_date provided in recordMilestoneProgress
  describe('recordMilestoneProgress: observed_date provided (L180/196)', () => {
    it('should use provided observed_date for update path', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      (mockPrismaService as any).staff = {
        findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }),
      };
      Object.assign(mockPrismaService, {
        students: {
          findFirst: jest.fn().mockResolvedValue({ id: 's-1' }),
        },
      });
      const milestones = {
        findFirst: jest.fn().mockResolvedValue({ id: 'm-1' }),
        findMany: jest.fn(),
      };
      Object.assign(mockPrismaService, {
        developmental_milestones: milestones,
      });
      const progress = {
        findFirst: jest.fn().mockResolvedValue({ id: 'mp1' }),
        update: jest.fn().mockResolvedValue({ id: 'mp1' }),
        create: jest.fn(),
      };
      Object.assign(mockPrismaService, { child_milestone_progress: progress });

      await service.recordMilestoneProgress(
        'user-1',
        wireInput({
          student_id: 's-1',
          milestone_id: 'm-1',
          status: 'achieved',
          observed_date: '2024-06-15',
        }),
      );

      // The milestone is resolved inside the caller tenant before the write.
      expect(milestones.findFirst).toHaveBeenCalledWith({
        where: { id: 'm-1', tenant_id: 'tenant-1' },
        select: { id: true },
      });
      expect(progress.findFirst).toHaveBeenCalledWith({
        where: {
          student_id: 's-1',
          milestone_id: 'm-1',
          tenant_id: 'tenant-1',
        },
      });
      expect(progress.update).toHaveBeenCalledWith({
        where: { id: 'mp1', tenant_id: 'tenant-1' },
        data: {
          status: 'achieved',
          observed_date: new Date('2024-06-15'),
          notes: undefined,
          assessed_by: 'staff-1',
        },
      });
      expect(progress.create).not.toHaveBeenCalled();
    });

    it('should use provided observed_date for create path', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      (mockPrismaService as any).staff = {
        findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }),
      };
      Object.assign(mockPrismaService, {
        students: {
          findFirst: jest.fn().mockResolvedValue({ id: 's-1' }),
        },
      });
      Object.assign(mockPrismaService, {
        developmental_milestones: {
          findFirst: jest.fn().mockResolvedValue({ id: 'm-1' }),
          findMany: jest.fn(),
        },
      });
      const progress = {
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn(),
        create: jest.fn().mockResolvedValue({ id: 'mp-new' }),
      };
      Object.assign(mockPrismaService, { child_milestone_progress: progress });

      await service.recordMilestoneProgress(
        'user-1',
        wireInput({
          student_id: 's-1',
          milestone_id: 'm-1',
          status: 'emerging',
          observed_date: '2024-06-15',
        }),
      );

      expect(progress.create).toHaveBeenCalledWith({
        data: {
          tenant_id: 'tenant-1',
          assessed_by: 'staff-1',
          student_id: 's-1',
          milestone_id: 'm-1',
          status: 'emerging',
          observed_date: new Date('2024-06-15'),
          notes: undefined,
        },
      });
      expect(progress.update).not.toHaveBeenCalled();
    });
  });

  // L180/196 arm=0 — observed_date is provided (truthy), new Date(observed_date) used
  describe('recordMilestoneProgress — with observed_date', () => {
    it('should use default date when observed_date is null', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      Object.assign(mockPrismaService, {
        staff: {
          findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }),
        },
      });
      Object.assign(mockPrismaService, {
        students: {
          findFirst: jest.fn().mockResolvedValue({ id: 's-1' }),
        },
      });
      Object.assign(mockPrismaService, {
        developmental_milestones: {
          findFirst: jest.fn().mockResolvedValue({ id: 'm-1' }),
          findMany: jest.fn(),
        },
      });
      const progress = {
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn(),
        create: jest.fn().mockResolvedValue({ id: 'mp2' }),
      };
      Object.assign(mockPrismaService, { child_milestone_progress: progress });

      await service.recordMilestoneProgress(
        'user-1',
        wireInput({
          student_id: 's-1',
          milestone_id: 'm-1',
          status: 'achieved',
          observed_date: null,
        }),
      );

      // @db.Date: the default is the tenant-local calendar day at UTC midnight
      // (the client refuses a bare string), never the raw instant.
      const written = progress.create.mock.calls[0][0].data
        .observed_date as Date;
      expect(written.toISOString()).toMatch(/T00:00:00\.000Z$/);
    });
  });
});
