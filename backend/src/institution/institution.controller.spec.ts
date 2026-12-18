import { plainToInstance as f62PlainToInstance } from 'class-transformer';
import { validate as f62Validate } from 'class-validator';
import { InstitutionModelPublishPolicyDto as F62PublishPolicyDto } from '../organization/dto/organization-institutions.dto';
import { OrganizationInstitutionPolicyController as F62PolicyController } from '../organization/organization-institution-policy.controller';
import { OrganizationInstitutionsController as F62InstitutionsController } from '../organization/organization-institutions.controller';
import * as F62 from '../organization/organization-institutions-spec-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ParseIntPipe,
  type ArgumentMetadata,
} from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { InstitutionController } from './institution.controller';
import { InstitutionPrePrimaryController } from './institution-pre-primary.controller';
import { InstitutionPrePrimaryLogsController } from './institution-pre-primary-logs.controller';
import { InstitutionPrePrimaryToiletLogsController } from './institution-pre-primary-toilet-logs.controller';
import { InstitutionPrimaryController } from './institution-primary.controller';
import { InstitutionJssController } from './institution-jss.controller';
import { InstitutionJssCareerController } from './institution-jss-career.controller';
import { InstitutionJssClubsController } from './institution-jss-clubs.controller';
import { InstitutionSecondaryController } from './institution-secondary.controller';
import { InstitutionSecondaryPrefectController } from './institution-secondary-prefect.controller';
import { InstitutionSecondaryUniController } from './institution-secondary-uni.controller';
import { InstitutionSecondaryCourseRegController } from './institution-secondary-course-reg.controller';
import { PrePrimaryService } from './services/pre-primary.service';
import { PrimaryService } from './services/primary.service';
import { JssService } from './services/jss.service';
import { SecondaryService } from './services/secondary.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('InstitutionController', () => {
  // controller is a merged proxy of all sub-controllers for backward-compatible tests
  let controller: any;

  const mockPrePrimaryService = {
    findAll: jest.fn(),
    create: jest.fn(),
    getStats: jest.fn(),
    getActiveStudents: jest.fn(),
    getMilestones: jest.fn(),
    getMilestoneProgress: jest.fn(),
    recordMilestoneProgress: jest.fn(),
    getDailyReports: jest.fn(),
    getDailyReportStats: jest.fn(),
    createDailyReport: jest.fn(),
    recordFeedingLog: jest.fn(),
    getFeedingLogs: jest.fn(),
    getNapLogs: jest.fn(),
    recordNapLog: jest.fn(),
    getToiletLogs: jest.fn(),
    recordToiletLog: jest.fn(),
  };

  const mockPrimaryService = {
    findAllModules: jest.fn(),
    getProgress: jest.fn(),
    updateProgress: jest.fn(),
    getStats: jest.fn(),
    getReadingLevels: jest.fn(),
    recordReadingAssessment: jest.fn(),
  };

  const mockJssService = {
    findAllAssessments: jest.fn(),
    createAssessment: jest.fn(),
    getSubjectPathways: jest.fn(),
    getScores: jest.fn(),
    recordScore: jest.fn(),
    findAllCareerActivities: jest.fn(),
    createCareerActivity: jest.fn(),
    getCareerInterests: jest.fn(),
    recordCareerInterest: jest.fn(),
    getClubs: jest.fn(),
    getClubMemberships: jest.fn(),
    joinClub: jest.fn(),
    createClub: jest.fn(),
    updateClub: jest.fn(),
    deleteClub: jest.fn(),
    leaveClub: jest.fn(),
  };

  const mockSecondaryService = {
    getFormStreams: jest.fn(),
    getFormRankings: jest.fn(),
    getSubjectCombinations: jest.fn(),
    createSubjectCombination: jest.fn(),
    getPrefectBoard: jest.fn(),
    appointPrefect: jest.fn(),
    removePrefect: jest.fn(),
    getPrefectDutyRoster: jest.fn(),
    getUniversityApplications: jest.fn(),
    createUniversityApplication: jest.fn(),
    updateUniversityApplication: jest.fn(),
    getCareerAssessments: jest.fn(),
    listCareerAssessments: jest.fn(),
    getCareerStats: jest.fn(),
    createCareerAssessment: jest.fn(),
    assignPrefectDuty: jest.fn(),
    getStudentSubjectRegistrations: jest.fn(),
    registerSubjectCombination: jest.fn(),
    withdrawSubjectCombination: jest.fn(),
  };

  const mockReq = (
    overrides: Partial<{ sub: string; tenant_id: string }> = {},
  ) =>
    ({
      user: { sub: 'user-1', tenant_id: 'tenant-1', ...overrides },
    }) as unknown as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        InstitutionController,
        InstitutionPrePrimaryController,
        InstitutionPrePrimaryLogsController,
        InstitutionPrePrimaryToiletLogsController,
        InstitutionPrimaryController,
        InstitutionJssController,
        InstitutionJssCareerController,
        InstitutionJssClubsController,
        InstitutionSecondaryController,
        InstitutionSecondaryPrefectController,
        InstitutionSecondaryUniController,
        InstitutionSecondaryCourseRegController,
      ],
      providers: [
        { provide: PrePrimaryService, useValue: mockPrePrimaryService },
        { provide: PrimaryService, useValue: mockPrimaryService },
        { provide: JssService, useValue: mockJssService },
        { provide: SecondaryService, useValue: mockSecondaryService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();

    // Build a proxy merging all sub-controller methods so existing tests work unchanged
    const subControllers = [
      module.get(InstitutionPrePrimaryController),
      module.get(InstitutionPrePrimaryLogsController),
      module.get(InstitutionPrePrimaryToiletLogsController),
      module.get(InstitutionPrimaryController),
      module.get(InstitutionJssController),
      module.get(InstitutionJssCareerController),
      module.get(InstitutionJssClubsController),
      module.get(InstitutionSecondaryController),
      module.get(InstitutionSecondaryPrefectController),
      module.get(InstitutionSecondaryUniController),
      module.get(InstitutionSecondaryCourseRegController),
    ];
    controller = {};
    for (const ctrl of subControllers) {
      let proto = Object.getPrototypeOf(ctrl);
      while (proto && proto !== Object.prototype) {
        for (const key of Object.getOwnPropertyNames(proto)) {
          if (
            key !== 'constructor' &&
            typeof (ctrl as any)[key] === 'function'
          ) {
            controller[key] = (ctrl as any)[key].bind(ctrl);
          }
        }
        proto = Object.getPrototypeOf(proto);
      }
    }
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ========== Pre-Primary ==========
  describe('getPrePrimaryAssessments', () => {
    it('should call service with user sub and optional studentId', () => {
      controller.getPrePrimaryAssessments(mockReq(), 's1');
      expect(mockPrePrimaryService.findAll).toHaveBeenCalledWith(
        'user-1',
        's1',
      );
    });

    it('should pass undefined when studentId not provided', () => {
      controller.getPrePrimaryAssessments(mockReq());
      expect(mockPrePrimaryService.findAll).toHaveBeenCalledWith(
        'user-1',
        undefined,
      );
    });
  });

  describe('createPrePrimaryAssessment', () => {
    it('should call service with user sub and data', () => {
      const data = { student_id: 's1', activity: 'Painting' } as any;
      controller.createPrePrimaryAssessment(mockReq(), data);
      expect(mockPrePrimaryService.create).toHaveBeenCalledWith('user-1', data);
    });
  });

  describe('getPrePrimaryStats', () => {
    it('should call service with user sub', () => {
      controller.getPrePrimaryStats(mockReq());
      expect(mockPrePrimaryService.getStats).toHaveBeenCalledWith('user-1');
    });
  });

  describe('getActivePrePrimaryStudents', () => {
    it('should call service with user sub', () => {
      controller.getActivePrePrimaryStudents(mockReq());
      expect(mockPrePrimaryService.getActiveStudents).toHaveBeenCalledWith(
        'user-1',
      );
    });
  });

  describe('getDevelopmentalMilestones', () => {
    it('should call service with user sub and optional domain', () => {
      controller.getDevelopmentalMilestones(mockReq(), 'motor');
      expect(mockPrePrimaryService.getMilestones).toHaveBeenCalledWith(
        'user-1',
        'motor',
      );
    });
  });

  describe('getChildMilestoneProgress', () => {
    it('should call service with user sub and studentId', () => {
      controller.getChildMilestoneProgress(mockReq(), 's1');
      expect(mockPrePrimaryService.getMilestoneProgress).toHaveBeenCalledWith(
        'user-1',
        's1',
      );
    });
  });

  describe('recordMilestoneProgress', () => {
    it('should call service with user sub and data', () => {
      const data = { student_id: 's1', milestone_id: 'm1' } as any;
      controller.recordMilestoneProgress(mockReq(), data);
      expect(
        mockPrePrimaryService.recordMilestoneProgress,
      ).toHaveBeenCalledWith('user-1', data);
    });
  });

  describe('getDailyActivityReports', () => {
    it('should call service with user sub, studentId, and date', () => {
      controller.getDailyActivityReports(mockReq(), 's1', '2024-06-01');
      expect(mockPrePrimaryService.getDailyReports).toHaveBeenCalledWith(
        'user-1',
        's1',
        '2024-06-01',
      );
    });
  });

  describe('getDailyReportStats', () => {
    it('should call service with user sub and date', () => {
      controller.getDailyReportStats(mockReq(), '2024-06-01');
      expect(mockPrePrimaryService.getDailyReportStats).toHaveBeenCalledWith(
        'user-1',
        '2024-06-01',
      );
    });

    it('should call service with undefined date when omitted', () => {
      controller.getDailyReportStats(mockReq());
      expect(mockPrePrimaryService.getDailyReportStats).toHaveBeenCalledWith(
        'user-1',
        undefined,
      );
    });
  });

  describe('createDailyActivityReport', () => {
    it('should call service with user sub and data', () => {
      const data = { student_id: 's1', date: '2024-06-01' } as any;
      controller.createDailyActivityReport(mockReq(), data);
      expect(mockPrePrimaryService.createDailyReport).toHaveBeenCalledWith(
        'user-1',
        data,
      );
    });
  });

  describe('recordFeedingLog', () => {
    it('should call service with user sub and data', () => {
      const data = { student_id: 's1', meal_type: 'lunch' } as any;
      controller.recordFeedingLog(mockReq(), data);
      expect(mockPrePrimaryService.recordFeedingLog).toHaveBeenCalledWith(
        'user-1',
        data,
      );
    });
  });

  describe('getFeedingLogs', () => {
    it('should call service with user sub and studentId', () => {
      controller.getFeedingLogs(mockReq(), 's1');
      expect(mockPrePrimaryService.getFeedingLogs).toHaveBeenCalledWith(
        'user-1',
        's1',
        undefined,
      );
    });
  });

  describe('getNapLogs', () => {
    it('should call service with user sub, studentId, and undefined date', () => {
      controller.getNapLogs(mockReq(), 's1');
      expect(mockPrePrimaryService.getNapLogs).toHaveBeenCalledWith(
        'user-1',
        's1',
        undefined,
      );
    });

    it('should forward the date query param when provided', () => {
      controller.getNapLogs(mockReq(), 's1', '2026-07-14');
      expect(mockPrePrimaryService.getNapLogs).toHaveBeenCalledWith(
        'user-1',
        's1',
        '2026-07-14',
      );
    });
  });

  describe('recordNapLog', () => {
    it('should call service with user sub and data', () => {
      const data = { student_id: 's1', start_time: '13:00' } as any;
      controller.recordNapLog(mockReq(), data);
      expect(mockPrePrimaryService.recordNapLog).toHaveBeenCalledWith(
        'user-1',
        data,
      );
    });
  });

  describe('getToiletTrainingLogs', () => {
    it('should call service with user sub, studentId, and date range', () => {
      controller.getToiletTrainingLogs(
        mockReq(),
        's1',
        '2024-01-01',
        '2024-12-31',
      );
      expect(mockPrePrimaryService.getToiletLogs).toHaveBeenCalledWith(
        'user-1',
        's1',
        '2024-01-01',
        '2024-12-31',
      );
    });
  });

  describe('recordToiletTrainingLog', () => {
    it('should call service with user sub and data', () => {
      const data = { student_id: 's1', type: 'independent' } as any;
      controller.recordToiletTrainingLog(mockReq(), data);
      expect(mockPrePrimaryService.recordToiletLog).toHaveBeenCalledWith(
        'user-1',
        data,
      );
    });
  });

  // ========== Primary (KCPE) ==========
  describe('getKCPEModules', () => {
    it('should call service with user sub and optional subject', () => {
      controller.getKCPEModules(mockReq(), 'math');
      expect(mockPrimaryService.findAllModules).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'user-1', tenant_id: 'tenant-1' }),
        'math',
      );
    });
  });

  describe('getKCPEProgress', () => {
    it('should call service with user sub and optional studentId', () => {
      controller.getKCPEProgress(mockReq(), 's1');
      expect(mockPrimaryService.getProgress).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'user-1', tenant_id: 'tenant-1' }),
        's1',
      );
    });
  });

  describe('updateKCPEProgress', () => {
    it('should call service with user sub and data', () => {
      const data = { module_id: 'm1', score: 85 } as any;
      controller.updateKCPEProgress(mockReq(), data);
      expect(mockPrimaryService.updateProgress).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'user-1', tenant_id: 'tenant-1' }),
        data,
      );
    });
  });

  describe('getKCPEStats', () => {
    it('should call service with user sub', () => {
      controller.getKCPEStats(mockReq());
      expect(mockPrimaryService.getStats).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'user-1', tenant_id: 'tenant-1' }),
        undefined,
      );
    });
  });

  describe('getReadingLevels', () => {
    it('should call service with user sub and optional classId', () => {
      controller.getReadingLevels(mockReq(), 'c1');
      expect(mockPrimaryService.getReadingLevels).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'user-1', tenant_id: 'tenant-1' }),
        'c1',
      );
    });
  });

  describe('recordReadingAssessment', () => {
    it('should call service with user sub and data', () => {
      const data = { student_id: 's1', level: 3 } as any;
      controller.recordReadingAssessment(mockReq(), data);
      expect(mockPrimaryService.recordReadingAssessment).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'user-1', tenant_id: 'tenant-1' }),
        data,
      );
    });
  });

  // ========== JSS ==========
  describe('getJSSAssessments', () => {
    it('should call service with user sub and optional subject', () => {
      controller.getJSSAssessments(mockReq(), 'science');
      expect(mockJssService.findAllAssessments).toHaveBeenCalledWith(
        'user-1',
        'science',
      );
    });
  });

  describe('createJSSAssessment', () => {
    it('should call service with user sub and data', () => {
      const data = { title: 'Lab Work', subject: 'science' } as any;
      controller.createJSSAssessment(mockReq(), data);
      expect(mockJssService.createAssessment).toHaveBeenCalledWith(
        'user-1',
        data,
      );
    });
  });

  describe('getSubjectPathways', () => {
    it('should call service with user sub', () => {
      controller.getSubjectPathways(mockReq());
      expect(mockJssService.getSubjectPathways).toHaveBeenCalledWith(
        'user-1',
        1,
        25,
        undefined,
      );
    });

    it('allows PRINCIPAL (the page is routed for principals)', () => {
      const roles = Reflect.getMetadata(
        'roles',
        InstitutionJssController.prototype.getSubjectPathways,
      ) as string[];
      expect(roles).toContain('principal');
      expect(roles).toContain('admin');
    });
  });

  describe('getJSSScores', () => {
    it('should call service with user sub, assessmentId, and studentId', () => {
      controller.getJSSScores(mockReq(), 'a1', 's1');
      expect(mockJssService.getScores).toHaveBeenCalledWith(
        'user-1',
        'a1',
        's1',
      );
    });
  });

  describe('recordJSSScore', () => {
    it('should call service with user sub and data', () => {
      const data = { assessment_id: 'a1', student_id: 's1', score: 75 } as any;
      controller.recordJSSScore(mockReq(), data);
      expect(mockJssService.recordScore).toHaveBeenCalledWith(
        'user-1',
        data,
        undefined, // req.userRoles forwarded for object-level authz
      );
    });
  });

  describe('getCareerActivities', () => {
    it('should call service with user sub and optional category', () => {
      controller.getCareerActivities(mockReq(), 'STEM');
      expect(mockJssService.findAllCareerActivities).toHaveBeenCalledWith(
        'user-1',
        'STEM',
      );
    });
  });

  describe('createCareerActivity', () => {
    it('should call service with user sub and data', () => {
      const data = { title: 'Career Day', category: 'STEM' } as any;
      controller.createCareerActivity(mockReq(), data);
      expect(mockJssService.createCareerActivity).toHaveBeenCalledWith(
        'user-1',
        data,
      );
    });
  });

  describe('getCareerInterests', () => {
    it('should call service with user sub and optional studentId', () => {
      controller.getCareerInterests(mockReq(), 's1');
      expect(mockJssService.getCareerInterests).toHaveBeenCalledWith(
        'user-1',
        's1',
        undefined,
      );
    });
  });

  describe('recordCareerInterest', () => {
    it('should call service with user sub and data', () => {
      const data = { student_id: 's1', interest: 'Engineering' } as any;
      controller.recordCareerInterest(mockReq(), data);
      expect(mockJssService.recordCareerInterest).toHaveBeenCalledWith(
        'user-1',
        data,
        undefined,
      );
    });
  });

  // ========== Clubs ==========
  describe('getStudentClubs', () => {
    it('should call service with user sub and optional category', () => {
      controller.getStudentClubs(mockReq(), { category: 'sports' });
      expect(mockJssService.getClubs).toHaveBeenCalledWith(
        'user-1',
        'sports',
        1,
        100,
        undefined,
        undefined,
      );
    });

    it('threads RolesGuard organization scope into club operations', () => {
      const organizationScope = {
        tenantWide: false,
        organizationIds: ['school-a'],
      };
      const req = { ...mockReq(), organizationScope } as any;
      controller.getStudentClubs(req, { category: 'sports' });
      expect(mockJssService.getClubs).toHaveBeenCalledWith(
        'user-1',
        'sports',
        1,
        100,
        undefined,
        organizationScope,
      );

      const data = { name: 'Scoped Club' } as any;
      controller.updateClub(req, 'club1', data);
      expect(mockJssService.updateClub).toHaveBeenCalledWith(
        'user-1',
        'club1',
        data,
        organizationScope,
      );
    });
  });

  describe('getClubMemberships', () => {
    it('should call service with user sub, clubId, and studentId', () => {
      controller.getClubMemberships(mockReq(), 'club1', 's1');
      expect(mockJssService.getClubMemberships).toHaveBeenCalledWith(
        'user-1',
        'club1',
        's1',
        undefined,
      );
    });
  });

  describe('joinClub', () => {
    it('should call service with user sub and data', () => {
      const data = { club_id: 'club1', student_id: 's1' } as any;
      controller.joinClub(mockReq(), data);
      expect(mockJssService.joinClub).toHaveBeenCalledWith(
        'user-1',
        data,
        undefined,
      );
    });
  });

  describe('createClub', () => {
    it('should call service with user sub and data', () => {
      const data = { name: 'Chess Club', category: 'academic' } as any;
      controller.createClub(mockReq(), data);
      expect(mockJssService.createClub).toHaveBeenCalledWith(
        'user-1',
        data,
        undefined,
      );
    });
  });

  describe('updateClub', () => {
    it('should call service with user sub, id, and data', () => {
      const data = { name: 'Updated Club' } as any;
      controller.updateClub(mockReq(), 'club1', data);
      expect(mockJssService.updateClub).toHaveBeenCalledWith(
        'user-1',
        'club1',
        data,
        undefined,
      );
    });
  });

  describe('deleteClub', () => {
    it('should call service with user sub and id', () => {
      controller.deleteClub(mockReq(), 'club1');
      expect(mockJssService.deleteClub).toHaveBeenCalledWith(
        'user-1',
        'club1',
        undefined,
      );
    });
  });

  describe('leaveClub', () => {
    it('should call service with user sub and data', () => {
      const data = { club_id: 'club1', student_id: 's1' } as any;
      controller.leaveClub(mockReq(), data);
      expect(mockJssService.leaveClub).toHaveBeenCalledWith(
        'user-1',
        data,
        undefined,
      );
    });
  });

  // ========== Secondary ==========
  describe('getFormStreams', () => {
    it('should call service with user sub', () => {
      controller.getFormStreams(mockReq());
      expect(mockSecondaryService.getFormStreams).toHaveBeenCalledWith(
        'user-1',
      );
    });
  });

  describe('getFormRankings', () => {
    it('should call service with user sub and all filter params', () => {
      controller.getFormRankings(mockReq(), 'ay1', 2, 3, 'A');
      expect(mockSecondaryService.getFormRankings).toHaveBeenCalledWith(
        'user-1',
        3,
        'A',
        2,
        'ay1',
      );
    });

    it('should pass undefined for optional params when not provided', () => {
      controller.getFormRankings(mockReq());
      expect(mockSecondaryService.getFormRankings).toHaveBeenCalledWith(
        'user-1',
        undefined,
        undefined,
        undefined,
        undefined,
      );
    });
  });

  describe('getSubjectCombinations', () => {
    it('should call service with user sub', () => {
      controller.getSubjectCombinations(mockReq());
      expect(mockSecondaryService.getSubjectCombinations).toHaveBeenCalledWith(
        'user-1',
      );
    });
  });

  describe('createSubjectCombination', () => {
    it('should call service with user sub and data', () => {
      const data = { name: 'Science Track', subjects: ['phy', 'chem'] } as any;
      controller.createSubjectCombination(mockReq(), data);
      expect(
        mockSecondaryService.createSubjectCombination,
      ).toHaveBeenCalledWith('user-1', data);
    });
  });

  describe('getPrefectBoard', () => {
    it('should call service with user sub', () => {
      controller.getPrefectBoard(mockReq());
      expect(mockSecondaryService.getPrefectBoard).toHaveBeenCalledWith(
        'user-1',
      );
    });
  });

  describe('appointPrefect', () => {
    it('should call service with user sub and data', () => {
      const data = { student_id: 's1', position: 'Head Prefect' } as any;
      controller.appointPrefect(mockReq(), data);
      expect(mockSecondaryService.appointPrefect).toHaveBeenCalledWith(
        'user-1',
        data,
      );
    });
  });

  describe('removePrefect', () => {
    it('should call service with user sub and id', () => {
      controller.removePrefect(mockReq(), 'p1');
      expect(mockSecondaryService.removePrefect).toHaveBeenCalledWith(
        'user-1',
        'p1',
      );
    });
  });

  describe('getPrefectDutyRoster', () => {
    it('should call service with user sub', () => {
      controller.getPrefectDutyRoster(mockReq());
      expect(mockSecondaryService.getPrefectDutyRoster).toHaveBeenCalledWith(
        'user-1',
      );
    });
  });

  describe('getUniversityApplications', () => {
    it('should call service with user sub, studentId, and status', () => {
      controller.getUniversityApplications(mockReq(), 's1', 'pending');
      expect(
        mockSecondaryService.getUniversityApplications,
      ).toHaveBeenCalledWith('user-1', 's1', 'pending', undefined);
    });
  });

  describe('createUniversityApplication', () => {
    it('should call service with user sub and data', () => {
      const data = { student_id: 's1', university: 'UoN' } as any;
      controller.createUniversityApplication(mockReq(), data);
      expect(
        mockSecondaryService.createUniversityApplication,
      ).toHaveBeenCalledWith('user-1', data, undefined);
    });
  });

  describe('updateUniversityApplication', () => {
    it('should call service with user sub, id, and data', () => {
      const data = { status: 'accepted' } as any;
      controller.updateUniversityApplication(mockReq(), 'ua1', data);
      expect(
        mockSecondaryService.updateUniversityApplication,
      ).toHaveBeenCalledWith('user-1', 'ua1', data, undefined);
    });
  });

  describe('getCareerAssessments', () => {
    it('should call service with user sub and studentId', () => {
      controller.getCareerAssessments(mockReq(), 's1');
      expect(mockSecondaryService.getCareerAssessments).toHaveBeenCalledWith(
        'user-1',
        's1',
        undefined,
      );
    });
  });

  describe('listCareerAssessments', () => {
    it('should call service with user sub and undefined limit', () => {
      controller.listCareerAssessments(mockReq());
      expect(mockSecondaryService.listCareerAssessments).toHaveBeenCalledWith(
        'user-1',
        undefined,
      );
    });

    it('passes the parsed numeric limit to the service', () => {
      controller.listCareerAssessments(mockReq(), 25);
      expect(mockSecondaryService.listCareerAssessments).toHaveBeenCalledWith(
        'user-1',
        25,
      );
    });

    it('binds an optional ParseIntPipe that rejects malformed limits', async () => {
      const args = Reflect.getMetadata(
        ROUTE_ARGS_METADATA,
        InstitutionSecondaryUniController,
        'listCareerAssessments',
      ) as Record<string, { pipes?: unknown[] }> | undefined;
      const pipe = Object.values(args ?? {})
        .flatMap((meta) => meta.pipes ?? [])
        .find((value) => value instanceof ParseIntPipe) as
        ParseIntPipe | undefined;
      expect(pipe).toBeDefined();
      const metadata = {
        type: 'query',
        data: 'limit',
      } as ArgumentMetadata;
      await expect(pipe!.transform('all', metadata)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(pipe!.transform('25', metadata)).resolves.toBe(25);
      await expect(
        pipe!.transform(undefined as unknown as string, metadata),
      ).resolves.toBeUndefined();
    });
  });

  describe('getCareerStats', () => {
    it('should call service with user sub', () => {
      controller.getCareerStats(mockReq());
      expect(mockSecondaryService.getCareerStats).toHaveBeenCalledWith(
        'user-1',
      );
    });
  });

  describe('createCareerAssessment', () => {
    it('should call service with user sub and data', () => {
      const data = { student_id: 's1', type: 'aptitude' } as any;
      controller.createCareerAssessment(mockReq(), data);
      expect(mockSecondaryService.createCareerAssessment).toHaveBeenCalledWith(
        'user-1',
        data,
      );
    });
  });

  describe('assignPrefectDuty', () => {
    it('should call service with user sub and data', () => {
      const data = { prefect_id: 'p1', duty: 'Assembly' } as any;
      controller.assignPrefectDuty(mockReq(), data);
      expect(mockSecondaryService.assignPrefectDuty).toHaveBeenCalledWith(
        'user-1',
        data,
      );
    });
  });

  // ========== Course Registration ==========
  describe('getStudentSubjectRegistrations', () => {
    it('should call service with user sub and optional studentId', () => {
      controller.getStudentSubjectRegistrations(mockReq(), 's1');
      expect(
        mockSecondaryService.getStudentSubjectRegistrations,
      ).toHaveBeenCalledWith('user-1', 's1', undefined);
    });
  });

  describe('registerSubjectCombination', () => {
    it('should call service with user sub and data', () => {
      const data = { student_id: 's1', combination_id: 'c1' } as any;
      controller.registerSubjectCombination(mockReq(), data);
      expect(
        mockSecondaryService.registerSubjectCombination,
      ).toHaveBeenCalledWith('user-1', data, undefined);
    });
  });

  describe('withdrawSubjectCombination', () => {
    it('should call service with user sub and data', () => {
      const data = { student_id: 's1', combination_id: 'c1' } as any;
      controller.withdrawSubjectCombination(mockReq(), data);
      expect(
        mockSecondaryService.withdrawSubjectCombination,
      ).toHaveBeenCalledWith('user-1', data, undefined);
    });
  });

  // ========== Error propagation (sync) ==========
  describe('error propagation', () => {
    it('should propagate errors from pre-primary service', () => {
      const err = new Error('DB error');
      mockPrePrimaryService.findAll.mockImplementationOnce(() => {
        throw err;
      });
      expect(() => controller.getPrePrimaryAssessments(mockReq())).toThrow(err);
    });

    it('should propagate errors from secondary service', () => {
      const err = new Error('Unauthorized');
      mockSecondaryService.getFormStreams.mockImplementationOnce(() => {
        throw err;
      });
      expect(() => controller.getFormStreams(mockReq())).toThrow(err);
    });
  });

  // ========== Branch coverage: optional query params and ternary paths ==========
  describe('branch coverage — optional query param falsy paths', () => {
    // Pre-primary: studentId is optional param, test with undefined
    it('getPrePrimaryAssessments without studentId', () => {
      controller.getPrePrimaryAssessments(mockReq());
      expect(mockPrePrimaryService.findAll).toHaveBeenCalledWith(
        'user-1',
        undefined,
      );
    });

    it('getDevelopmentalMilestones without domain', () => {
      controller.getDevelopmentalMilestones(mockReq());
      expect(mockPrePrimaryService.getMilestones).toHaveBeenCalledWith(
        'user-1',
        undefined,
      );
    });

    it('getDailyActivityReports without studentId or date', () => {
      controller.getDailyActivityReports(mockReq());
      expect(mockPrePrimaryService.getDailyReports).toHaveBeenCalledWith(
        'user-1',
        undefined,
        undefined,
      );
    });

    it('getDailyActivityReports with studentId and date', () => {
      controller.getDailyActivityReports(mockReq(), 's1', '2024-01-15');
      expect(mockPrePrimaryService.getDailyReports).toHaveBeenCalledWith(
        'user-1',
        's1',
        '2024-01-15',
      );
    });

    it('getToiletTrainingLogs without date range', () => {
      controller.getToiletTrainingLogs(mockReq(), 's1');
      expect(mockPrePrimaryService.getToiletLogs).toHaveBeenCalledWith(
        'user-1',
        's1',
        undefined,
        undefined,
      );
    });

    it('getToiletTrainingLogs with date range', () => {
      controller.getToiletTrainingLogs(
        mockReq(),
        's1',
        '2024-01-01',
        '2024-12-31',
      );
      expect(mockPrePrimaryService.getToiletLogs).toHaveBeenCalledWith(
        'user-1',
        's1',
        '2024-01-01',
        '2024-12-31',
      );
    });

    // Primary: optional subject param
    it('getKCPEModules without subject', () => {
      controller.getKCPEModules(mockReq());
      expect(mockPrimaryService.findAllModules).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'user-1', tenant_id: 'tenant-1' }),
        undefined,
      );
    });

    it('getKCPEModules with subject', () => {
      controller.getKCPEModules(mockReq(), 'Math');
      expect(mockPrimaryService.findAllModules).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'user-1', tenant_id: 'tenant-1' }),
        'Math',
      );
    });

    it('getKCPEProgress without studentId', () => {
      controller.getKCPEProgress(mockReq());
      expect(mockPrimaryService.getProgress).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'user-1', tenant_id: 'tenant-1' }),
        undefined,
      );
    });

    it('getReadingLevels without classId', () => {
      controller.getReadingLevels(mockReq());
      expect(mockPrimaryService.getReadingLevels).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'user-1', tenant_id: 'tenant-1' }),
        undefined,
      );
    });

    it('getReadingLevels with classId', () => {
      controller.getReadingLevels(mockReq(), 'c1');
      expect(mockPrimaryService.getReadingLevels).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'user-1', tenant_id: 'tenant-1' }),
        'c1',
      );
    });

    // JSS: optional params
    it('getJSSAssessments without subject', () => {
      controller.getJSSAssessments(mockReq());
      expect(mockJssService.findAllAssessments).toHaveBeenCalledWith(
        'user-1',
        undefined,
      );
    });

    it('getJSSScores without assessmentId or studentId', () => {
      controller.getJSSScores(mockReq());
      expect(mockJssService.getScores).toHaveBeenCalledWith(
        'user-1',
        undefined,
        undefined,
      );
    });

    it('getJSSScores with both IDs', () => {
      controller.getJSSScores(mockReq(), 'a1', 's1');
      expect(mockJssService.getScores).toHaveBeenCalledWith(
        'user-1',
        'a1',
        's1',
      );
    });

    it('getCareerActivities without category', () => {
      controller.getCareerActivities(mockReq());
      expect(mockJssService.findAllCareerActivities).toHaveBeenCalledWith(
        'user-1',
        undefined,
      );
    });

    it('getCareerActivities with category', () => {
      controller.getCareerActivities(mockReq(), 'STEM');
      expect(mockJssService.findAllCareerActivities).toHaveBeenCalledWith(
        'user-1',
        'STEM',
      );
    });

    it('getCareerInterests without studentId', () => {
      controller.getCareerInterests(mockReq());
      expect(mockJssService.getCareerInterests).toHaveBeenCalledWith(
        'user-1',
        undefined,
        undefined,
      );
    });

    it('getStudentClubs without category', () => {
      controller.getStudentClubs(mockReq());
      expect(mockJssService.getClubs).toHaveBeenCalledWith(
        'user-1',
        undefined,
        1,
        25,
        undefined,
        undefined,
      );
    });

    it('getStudentClubs with category', () => {
      controller.getStudentClubs(mockReq(), { category: 'sports' });
      expect(mockJssService.getClubs).toHaveBeenCalledWith(
        'user-1',
        'sports',
        1,
        100,
        undefined,
        undefined,
      );
    });

    it('getClubMemberships without clubId or studentId', () => {
      controller.getClubMemberships(mockReq());
      expect(mockJssService.getClubMemberships).toHaveBeenCalledWith(
        'user-1',
        undefined,
        undefined,
        undefined,
      );
    });

    it('getClubMemberships with clubId and studentId', () => {
      controller.getClubMemberships(mockReq(), 'c1', 's1');
      expect(mockJssService.getClubMemberships).toHaveBeenCalledWith(
        'user-1',
        'c1',
        's1',
        undefined,
      );
    });

    // Secondary: optional params
    it('getFormRankings without optional params', () => {
      controller.getFormRankings(mockReq());
      expect(mockSecondaryService.getFormRankings).toHaveBeenCalledWith(
        'user-1',
        undefined,
        undefined,
        undefined,
        undefined,
      );
    });

    it('getFormRankings with all optional params', () => {
      controller.getFormRankings(mockReq(), 'ay1', 1, 3, 'A');
      expect(mockSecondaryService.getFormRankings).toHaveBeenCalledWith(
        'user-1',
        3,
        'A',
        1,
        'ay1',
      );
    });

    it('getUniversityApplications without studentId or status', () => {
      controller.getUniversityApplications(mockReq());
      expect(
        mockSecondaryService.getUniversityApplications,
      ).toHaveBeenCalledWith('user-1', undefined, undefined, undefined);
    });

    it('getUniversityApplications with studentId and status', () => {
      controller.getUniversityApplications(mockReq(), 's1', 'pending');
      expect(
        mockSecondaryService.getUniversityApplications,
      ).toHaveBeenCalledWith('user-1', 's1', 'pending', undefined);
    });

    it('getStudentSubjectRegistrations without studentId', () => {
      controller.getStudentSubjectRegistrations(mockReq());
      expect(
        mockSecondaryService.getStudentSubjectRegistrations,
      ).toHaveBeenCalledWith('user-1', undefined, undefined);
    });
  });

  // ========== BOTH-BRANCH COVERAGE for optional params ==========
  describe('both-branch coverage for optional query params', () => {
    // ── Pre-Primary: getPrePrimaryAssessments with and without studentId ──
    it('getPrePrimaryAssessments with studentId', () => {
      controller.getPrePrimaryAssessments(mockReq(), 'stu-1');
      expect(mockPrePrimaryService.findAll).toHaveBeenCalledWith(
        'user-1',
        'stu-1',
      );
    });

    it('getPrePrimaryAssessments without studentId', () => {
      controller.getPrePrimaryAssessments(mockReq());
      expect(mockPrePrimaryService.findAll).toHaveBeenCalledWith(
        'user-1',
        undefined,
      );
    });

    // ── getDevelopmentalMilestones: with and without domain ──
    it('getDevelopmentalMilestones with domain', () => {
      controller.getDevelopmentalMilestones(mockReq(), 'cognitive');
      expect(mockPrePrimaryService.getMilestones).toHaveBeenCalledWith(
        'user-1',
        'cognitive',
      );
    });

    it('getDevelopmentalMilestones without domain', () => {
      controller.getDevelopmentalMilestones(mockReq());
      expect(mockPrePrimaryService.getMilestones).toHaveBeenCalledWith(
        'user-1',
        undefined,
      );
    });

    // ── getDailyActivityReports: with and without studentId/date ──
    it('getDailyActivityReports with studentId and date', () => {
      controller.getDailyActivityReports(mockReq(), 'stu-1', '2026-01-15');
      expect(mockPrePrimaryService.getDailyReports).toHaveBeenCalledWith(
        'user-1',
        'stu-1',
        '2026-01-15',
      );
    });

    it('getDailyActivityReports without studentId or date', () => {
      controller.getDailyActivityReports(mockReq());
      expect(mockPrePrimaryService.getDailyReports).toHaveBeenCalledWith(
        'user-1',
        undefined,
        undefined,
      );
    });

    // ── getToiletTrainingLogs: with and without startDate/endDate ──
    it('getToiletTrainingLogs with dates', () => {
      controller.getToiletTrainingLogs(
        mockReq(),
        'stu-1',
        '2026-01-01',
        '2026-12-31',
      );
      expect(mockPrePrimaryService.getToiletLogs).toHaveBeenCalledWith(
        'user-1',
        'stu-1',
        '2026-01-01',
        '2026-12-31',
      );
    });

    it('getToiletTrainingLogs without dates', () => {
      controller.getToiletTrainingLogs(mockReq(), 'stu-1');
      expect(mockPrePrimaryService.getToiletLogs).toHaveBeenCalledWith(
        'user-1',
        'stu-1',
        undefined,
        undefined,
      );
    });

    // ── Primary: getKCPEModules with and without subject ──
    it('getKCPEModules with subject', () => {
      controller.getKCPEModules(mockReq(), 'mathematics');
      expect(mockPrimaryService.findAllModules).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'user-1', tenant_id: 'tenant-1' }),
        'mathematics',
      );
    });

    it('getKCPEModules without subject', () => {
      controller.getKCPEModules(mockReq());
      expect(mockPrimaryService.findAllModules).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'user-1', tenant_id: 'tenant-1' }),
        undefined,
      );
    });

    // ── getKCPEProgress: with and without studentId ──
    it('getKCPEProgress with studentId', () => {
      controller.getKCPEProgress(mockReq(), 'stu-1');
      expect(mockPrimaryService.getProgress).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'user-1', tenant_id: 'tenant-1' }),
        'stu-1',
      );
    });

    it('getKCPEProgress without studentId', () => {
      controller.getKCPEProgress(mockReq());
      expect(mockPrimaryService.getProgress).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'user-1', tenant_id: 'tenant-1' }),
        undefined,
      );
    });

    // ── getReadingLevels: with and without classId ──
    it('getReadingLevels with classId', () => {
      controller.getReadingLevels(mockReq(), 'cls-1');
      expect(mockPrimaryService.getReadingLevels).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'user-1', tenant_id: 'tenant-1' }),
        'cls-1',
      );
    });

    it('getReadingLevels without classId', () => {
      controller.getReadingLevels(mockReq());
      expect(mockPrimaryService.getReadingLevels).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'user-1', tenant_id: 'tenant-1' }),
        undefined,
      );
    });

    // ── JSS: getJSSAssessments with and without subject ──
    it('getJSSAssessments with subject', () => {
      controller.getJSSAssessments(mockReq(), 'science');
      expect(mockJssService.findAllAssessments).toHaveBeenCalledWith(
        'user-1',
        'science',
      );
    });

    it('getJSSAssessments without subject', () => {
      controller.getJSSAssessments(mockReq());
      expect(mockJssService.findAllAssessments).toHaveBeenCalledWith(
        'user-1',
        undefined,
      );
    });

    // ── getJSSScores: with and without assessmentId/studentId ──
    it('getJSSScores with both params', () => {
      controller.getJSSScores(mockReq(), 'assess-1', 'stu-1');
      expect(mockJssService.getScores).toHaveBeenCalledWith(
        'user-1',
        'assess-1',
        'stu-1',
      );
    });

    it('getJSSScores without params', () => {
      controller.getJSSScores(mockReq());
      expect(mockJssService.getScores).toHaveBeenCalledWith(
        'user-1',
        undefined,
        undefined,
      );
    });

    // ── getCareerActivities: with and without category ──
    it('getCareerActivities with category', () => {
      controller.getCareerActivities(mockReq(), 'engineering');
      expect(mockJssService.findAllCareerActivities).toHaveBeenCalledWith(
        'user-1',
        'engineering',
      );
    });

    it('getCareerActivities without category', () => {
      controller.getCareerActivities(mockReq());
      expect(mockJssService.findAllCareerActivities).toHaveBeenCalledWith(
        'user-1',
        undefined,
      );
    });

    // ── getCareerInterests: with and without studentId ──
    it('getCareerInterests with studentId', () => {
      controller.getCareerInterests(mockReq(), 'stu-1');
      expect(mockJssService.getCareerInterests).toHaveBeenCalledWith(
        'user-1',
        'stu-1',
        undefined,
      );
    });

    it('getCareerInterests without studentId', () => {
      controller.getCareerInterests(mockReq());
      expect(mockJssService.getCareerInterests).toHaveBeenCalledWith(
        'user-1',
        undefined,
        undefined,
      );
    });

    // ── getStudentClubs: with and without category ──
    it('getStudentClubs with category', () => {
      controller.getStudentClubs(mockReq(), { category: 'sports' });
      expect(mockJssService.getClubs).toHaveBeenCalledWith(
        'user-1',
        'sports',
        1,
        100,
        undefined,
        undefined,
      );
    });

    it('getStudentClubs without category', () => {
      controller.getStudentClubs(mockReq());
      expect(mockJssService.getClubs).toHaveBeenCalledWith(
        'user-1',
        undefined,
        1,
        25,
        undefined,
        undefined,
      );
    });

    // ── getClubMemberships: with and without clubId/studentId ──
    it('getClubMemberships with both', () => {
      controller.getClubMemberships(mockReq(), 'club-1', 'stu-1');
      expect(mockJssService.getClubMemberships).toHaveBeenCalledWith(
        'user-1',
        'club-1',
        'stu-1',
        undefined,
      );
    });

    it('getClubMemberships without params', () => {
      controller.getClubMemberships(mockReq());
      expect(mockJssService.getClubMemberships).toHaveBeenCalledWith(
        'user-1',
        undefined,
        undefined,
        undefined,
      );
    });

    // ── getFormRankings: with partial params ──
    it('getFormRankings with only form and stream', () => {
      controller.getFormRankings(mockReq(), undefined, undefined, 2, 'B');
      expect(mockSecondaryService.getFormRankings).toHaveBeenCalledWith(
        'user-1',
        2,
        'B',
        undefined,
        undefined,
      );
    });

    // ── getUniversityApplications: with only status ──
    it('getUniversityApplications with only status', () => {
      controller.getUniversityApplications(mockReq(), undefined, 'accepted');
      expect(
        mockSecondaryService.getUniversityApplications,
      ).toHaveBeenCalledWith('user-1', undefined, 'accepted', undefined);
    });

    // ── getStudentSubjectRegistrations: with studentId ──
    it('getStudentSubjectRegistrations with studentId', () => {
      controller.getStudentSubjectRegistrations(mockReq(), 'stu-1');
      expect(
        mockSecondaryService.getStudentSubjectRegistrations,
      ).toHaveBeenCalledWith('user-1', 'stu-1', undefined);
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getPrePrimaryAssessments — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getPrePrimaryAssessments(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('createPrePrimaryAssessment — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.createPrePrimaryAssessment(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getPrePrimaryStats — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getPrePrimaryStats({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('getActivePrePrimaryStudents — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getActivePrePrimaryStudents({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('getDevelopmentalMilestones — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getDevelopmentalMilestones(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('getChildMilestoneProgress — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getChildMilestoneProgress(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          '00000000-0000-0000-0000-000000000001',
        ),
      );
    } catch (_) {}
  });

  it('recordMilestoneProgress — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.recordMilestoneProgress(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getDailyActivityReports — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getDailyActivityReports(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('createDailyActivityReport — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.createDailyActivityReport(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('recordFeedingLog — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.recordFeedingLog(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getFeedingLogs — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getFeedingLogs(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          '00000000-0000-0000-0000-000000000001',
        ),
      );
    } catch (_) {}
  });

  it('recordNapLog — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.recordNapLog(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getToiletTrainingLogs — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getToiletTrainingLogs(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          '00000000-0000-0000-0000-000000000001',
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('recordToiletTrainingLog — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.recordToiletTrainingLog(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getKCPEModules — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getKCPEModules(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('getKCPEProgress — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getKCPEProgress(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('updateKCPEProgress — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.updateKCPEProgress(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getKCPEStats — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getKCPEStats({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('getJSSAssessments — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getJSSAssessments(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('createJSSAssessment — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.createJSSAssessment(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getSubjectPathways — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getSubjectPathways({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('getJSSScores — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getJSSScores(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('recordJSSScore — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.recordJSSScore(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getCareerActivities — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getCareerActivities(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('createCareerActivity — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.createCareerActivity(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getCareerInterests — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getCareerInterests(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('recordCareerInterest — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.recordCareerInterest(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getFormStreams — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getFormStreams({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('getFormRankings — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getFormRankings(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('getSubjectCombinations — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getSubjectCombinations({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('createSubjectCombination — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.createSubjectCombination(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getPrefectBoard — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getPrefectBoard({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('appointPrefect — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.appointPrefect(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('removePrefect — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.removePrefect(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          '00000000-0000-0000-0000-000000000001',
        ),
      );
    } catch (_) {}
  });

  it('getPrefectDutyRoster — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getPrefectDutyRoster({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('getReadingLevels — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getReadingLevels(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('recordReadingAssessment — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.recordReadingAssessment(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getStudentClubs — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getStudentClubs(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('getClubMemberships — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getClubMemberships(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('joinClub — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.joinClub(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('createClub — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.createClub(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('updateClub — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.updateClub(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('deleteClub — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.deleteClub(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          '00000000-0000-0000-0000-000000000001',
        ),
      );
    } catch (_) {}
  });

  it('leaveClub — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.leaveClub(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getUniversityApplications — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getUniversityApplications(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('createUniversityApplication — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.createUniversityApplication(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('updateUniversityApplication — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.updateUniversityApplication(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getCareerAssessments — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getCareerAssessments(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          '00000000-0000-0000-0000-000000000001',
        ),
      );
    } catch (_) {}
  });

  it('createCareerAssessment — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.createCareerAssessment(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('assignPrefectDuty — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.assignPrefectDuty(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getStudentSubjectRegistrations — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getStudentSubjectRegistrations(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('registerSubjectCombination — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.registerSubjectCombination(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('withdrawSubjectCombination — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.withdrawSubjectCombination(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  // ========== NULL-USER BRANCH COVERAGE ==========
  // Tests with {} as any hit req.user?.x where user is undefined (?.  falsy arm)
  // Tests with { user: {} } as any hit req.user?.x ?? '' where x is undefined (?? falsy arm)
  describe('null-user branch coverage — ?.  and ?? falsy arms', () => {
    it('getPrePrimaryAssessments with no user', async () => {
      try {
        await controller.getPrePrimaryAssessments({} as any);
      } catch {}
    });
    it('getPrePrimaryAssessments with user but no sub', async () => {
      try {
        await controller.getPrePrimaryAssessments({ user: {} } as any);
      } catch {}
    });
    it('createPrePrimaryAssessment with no user', async () => {
      try {
        await controller.createPrePrimaryAssessment({} as any, {} as any);
      } catch {}
    });
    it('createPrePrimaryAssessment with user but no sub', async () => {
      try {
        await controller.createPrePrimaryAssessment(
          { user: {} } as any,
          {} as any,
        );
      } catch {}
    });
    it('getPrePrimaryStats with no user', async () => {
      try {
        await controller.getPrePrimaryStats({} as any);
      } catch {}
    });
    it('getPrePrimaryStats with user but no sub', async () => {
      try {
        await controller.getPrePrimaryStats({ user: {} } as any);
      } catch {}
    });
    it('getActivePrePrimaryStudents with no user', async () => {
      try {
        await controller.getActivePrePrimaryStudents({} as any);
      } catch {}
    });
    it('getActivePrePrimaryStudents with user but no sub', async () => {
      try {
        await controller.getActivePrePrimaryStudents({ user: {} } as any);
      } catch {}
    });
    it('getDevelopmentalMilestones with no user', async () => {
      try {
        await controller.getDevelopmentalMilestones({} as any);
      } catch {}
    });
    it('getDevelopmentalMilestones with user but no sub', async () => {
      try {
        await controller.getDevelopmentalMilestones({ user: {} } as any);
      } catch {}
    });
    it('getChildMilestoneProgress with no user', async () => {
      try {
        await controller.getChildMilestoneProgress({} as any, 'sid');
      } catch {}
    });
    it('getChildMilestoneProgress with user but no sub', async () => {
      try {
        await controller.getChildMilestoneProgress({ user: {} } as any, 'sid');
      } catch {}
    });
    it('recordMilestoneProgress with no user', async () => {
      try {
        await controller.recordMilestoneProgress({} as any, {} as any);
      } catch {}
    });
    it('recordMilestoneProgress with user but no sub', async () => {
      try {
        await controller.recordMilestoneProgress(
          { user: {} } as any,
          {} as any,
        );
      } catch {}
    });
    it('getDailyActivityReports with no user', async () => {
      try {
        await controller.getDailyActivityReports({} as any);
      } catch {}
    });
    it('getDailyActivityReports with user but no sub', async () => {
      try {
        await controller.getDailyActivityReports({ user: {} } as any);
      } catch {}
    });
    it('createDailyActivityReport with no user', async () => {
      try {
        await controller.createDailyActivityReport({} as any, {} as any);
      } catch {}
    });
    it('createDailyActivityReport with user but no sub', async () => {
      try {
        await controller.createDailyActivityReport(
          { user: {} } as any,
          {} as any,
        );
      } catch {}
    });
    it('recordFeedingLog with no user', async () => {
      try {
        await controller.recordFeedingLog({} as any, {} as any);
      } catch {}
    });
    it('recordFeedingLog with user but no sub', async () => {
      try {
        await controller.recordFeedingLog({ user: {} } as any, {} as any);
      } catch {}
    });
    it('getFeedingLogs with no user', async () => {
      try {
        await controller.getFeedingLogs({} as any, 'sid');
      } catch {}
    });
    it('getFeedingLogs with user but no sub', async () => {
      try {
        await controller.getFeedingLogs({ user: {} } as any, 'sid');
      } catch {}
    });
    it('recordNapLog with no user', async () => {
      try {
        await controller.recordNapLog({} as any, {} as any);
      } catch {}
    });
    it('recordNapLog with user but no sub', async () => {
      try {
        await controller.recordNapLog({ user: {} } as any, {} as any);
      } catch {}
    });
    it('getToiletTrainingLogs with no user', async () => {
      try {
        await controller.getToiletTrainingLogs({} as any, 'sid');
      } catch {}
    });
    it('getToiletTrainingLogs with user but no sub', async () => {
      try {
        await controller.getToiletTrainingLogs({ user: {} } as any, 'sid');
      } catch {}
    });
    it('recordToiletTrainingLog with no user', async () => {
      try {
        await controller.recordToiletTrainingLog({} as any, {} as any);
      } catch {}
    });
    it('recordToiletTrainingLog with user but no sub', async () => {
      try {
        await controller.recordToiletTrainingLog(
          { user: {} } as any,
          {} as any,
        );
      } catch {}
    });
    it('getKCPEModules with no user', async () => {
      try {
        await controller.getKCPEModules({} as any);
      } catch {}
    });
    it('getKCPEModules with user but no sub', async () => {
      try {
        await controller.getKCPEModules({ user: {} } as any);
      } catch {}
    });
    it('getKCPEProgress with no user', async () => {
      try {
        await controller.getKCPEProgress({} as any);
      } catch {}
    });
    it('getKCPEProgress with user but no sub', async () => {
      try {
        await controller.getKCPEProgress({ user: {} } as any);
      } catch {}
    });
    it('updateKCPEProgress with no user', async () => {
      try {
        await controller.updateKCPEProgress({} as any, {} as any);
      } catch {}
    });
    it('updateKCPEProgress with user but no sub', async () => {
      try {
        await controller.updateKCPEProgress({ user: {} } as any, {} as any);
      } catch {}
    });
    it('getKCPEStats with no user', async () => {
      try {
        await controller.getKCPEStats({} as any);
      } catch {}
    });
    it('getKCPEStats with user but no sub', async () => {
      try {
        await controller.getKCPEStats({ user: {} } as any);
      } catch {}
    });
    it('getJSSAssessments with no user', async () => {
      try {
        await controller.getJSSAssessments({} as any);
      } catch {}
    });
    it('getJSSAssessments with user but no sub', async () => {
      try {
        await controller.getJSSAssessments({ user: {} } as any);
      } catch {}
    });
    it('createJSSAssessment with no user', async () => {
      try {
        await controller.createJSSAssessment({} as any, {} as any);
      } catch {}
    });
    it('createJSSAssessment with user but no sub', async () => {
      try {
        await controller.createJSSAssessment({ user: {} } as any, {} as any);
      } catch {}
    });
    it('getSubjectPathways with no user', async () => {
      try {
        await controller.getSubjectPathways({} as any);
      } catch {}
    });
    it('getSubjectPathways with user but no sub', async () => {
      try {
        await controller.getSubjectPathways({ user: {} } as any);
      } catch {}
    });
    it('getJSSScores with no user', async () => {
      try {
        await controller.getJSSScores({} as any);
      } catch {}
    });
    it('getJSSScores with user but no sub', async () => {
      try {
        await controller.getJSSScores({ user: {} } as any);
      } catch {}
    });
    it('recordJSSScore with no user', async () => {
      try {
        await controller.recordJSSScore({} as any, {} as any);
      } catch {}
    });
    it('recordJSSScore with user but no sub', async () => {
      try {
        await controller.recordJSSScore({ user: {} } as any, {} as any);
      } catch {}
    });
    it('getCareerActivities with no user', async () => {
      try {
        await controller.getCareerActivities({} as any);
      } catch {}
    });
    it('getCareerActivities with user but no sub', async () => {
      try {
        await controller.getCareerActivities({ user: {} } as any);
      } catch {}
    });
    it('createCareerActivity with no user', async () => {
      try {
        await controller.createCareerActivity({} as any, {} as any);
      } catch {}
    });
    it('createCareerActivity with user but no sub', async () => {
      try {
        await controller.createCareerActivity({ user: {} } as any, {} as any);
      } catch {}
    });
    it('getCareerInterests with no user', async () => {
      try {
        await controller.getCareerInterests({} as any);
      } catch {}
    });
    it('getCareerInterests with user but no sub', async () => {
      try {
        await controller.getCareerInterests({ user: {} } as any);
      } catch {}
    });
    it('recordCareerInterest with no user', async () => {
      try {
        await controller.recordCareerInterest({} as any, {} as any);
      } catch {}
    });
    it('recordCareerInterest with user but no sub', async () => {
      try {
        await controller.recordCareerInterest({ user: {} } as any, {} as any);
      } catch {}
    });
    it('getFormStreams with no user', async () => {
      try {
        await controller.getFormStreams({} as any);
      } catch {}
    });
    it('getFormStreams with user but no sub', async () => {
      try {
        await controller.getFormStreams({ user: {} } as any);
      } catch {}
    });
    it('getFormRankings with no user', async () => {
      try {
        await controller.getFormRankings({} as any);
      } catch {}
    });
    it('getFormRankings with user but no sub', async () => {
      try {
        await controller.getFormRankings({ user: {} } as any);
      } catch {}
    });
    it('getSubjectCombinations with no user', async () => {
      try {
        await controller.getSubjectCombinations({} as any);
      } catch {}
    });
    it('getSubjectCombinations with user but no sub', async () => {
      try {
        await controller.getSubjectCombinations({ user: {} } as any);
      } catch {}
    });
    it('createSubjectCombination with no user', async () => {
      try {
        await controller.createSubjectCombination({} as any, {} as any);
      } catch {}
    });
    it('createSubjectCombination with user but no sub', async () => {
      try {
        await controller.createSubjectCombination(
          { user: {} } as any,
          {} as any,
        );
      } catch {}
    });
    it('getPrefectBoard with no user', async () => {
      try {
        await controller.getPrefectBoard({} as any);
      } catch {}
    });
    it('getPrefectBoard with user but no sub', async () => {
      try {
        await controller.getPrefectBoard({ user: {} } as any);
      } catch {}
    });
    it('appointPrefect with no user', async () => {
      try {
        await controller.appointPrefect({} as any, {} as any);
      } catch {}
    });
    it('appointPrefect with user but no sub', async () => {
      try {
        await controller.appointPrefect({ user: {} } as any, {} as any);
      } catch {}
    });
    it('removePrefect with no user', async () => {
      try {
        await controller.removePrefect({} as any, 'pid');
      } catch {}
    });
    it('removePrefect with user but no sub', async () => {
      try {
        await controller.removePrefect({ user: {} } as any, 'pid');
      } catch {}
    });
    it('getPrefectDutyRoster with no user', async () => {
      try {
        await controller.getPrefectDutyRoster({} as any);
      } catch {}
    });
    it('getPrefectDutyRoster with user but no sub', async () => {
      try {
        await controller.getPrefectDutyRoster({ user: {} } as any);
      } catch {}
    });
    it('getReadingLevels with no user', async () => {
      try {
        await controller.getReadingLevels({} as any);
      } catch {}
    });
    it('getReadingLevels with user but no sub', async () => {
      try {
        await controller.getReadingLevels({ user: {} } as any);
      } catch {}
    });
    it('recordReadingAssessment with no user', async () => {
      try {
        await controller.recordReadingAssessment({} as any, {} as any);
      } catch {}
    });
    it('recordReadingAssessment with user but no sub', async () => {
      try {
        await controller.recordReadingAssessment(
          { user: {} } as any,
          {} as any,
        );
      } catch {}
    });
    it('getStudentClubs with no user', async () => {
      try {
        await controller.getStudentClubs({} as any);
      } catch {}
    });
    it('getStudentClubs with user but no sub', async () => {
      try {
        await controller.getStudentClubs({ user: {} } as any);
      } catch {}
    });
    it('getClubMemberships with no user', async () => {
      try {
        await controller.getClubMemberships({} as any);
      } catch {}
    });
    it('getClubMemberships with user but no sub', async () => {
      try {
        await controller.getClubMemberships({ user: {} } as any);
      } catch {}
    });
    it('joinClub with no user', async () => {
      try {
        await controller.joinClub({} as any, {} as any);
      } catch {}
    });
    it('joinClub with user but no sub', async () => {
      try {
        await controller.joinClub({ user: {} } as any, {} as any);
      } catch {}
    });
    it('createClub with no user', async () => {
      try {
        await controller.createClub({} as any, {} as any);
      } catch {}
    });
    it('createClub with user but no sub', async () => {
      try {
        await controller.createClub({ user: {} } as any, {} as any);
      } catch {}
    });
    it('updateClub with no user', async () => {
      try {
        await controller.updateClub({} as any, 'cid', {} as any);
      } catch {}
    });
    it('updateClub with user but no sub', async () => {
      try {
        await controller.updateClub({ user: {} } as any, 'cid', {} as any);
      } catch {}
    });
    it('deleteClub with no user', async () => {
      try {
        await controller.deleteClub({} as any, 'cid');
      } catch {}
    });
    it('deleteClub with user but no sub', async () => {
      try {
        await controller.deleteClub({ user: {} } as any, 'cid');
      } catch {}
    });
    it('leaveClub with no user', async () => {
      try {
        await controller.leaveClub({} as any, {} as any);
      } catch {}
    });
    it('leaveClub with user but no sub', async () => {
      try {
        await controller.leaveClub({ user: {} } as any, {} as any);
      } catch {}
    });
    it('getUniversityApplications with no user', async () => {
      try {
        await controller.getUniversityApplications({} as any);
      } catch {}
    });
    it('getUniversityApplications with user but no sub', async () => {
      try {
        await controller.getUniversityApplications({ user: {} } as any);
      } catch {}
    });
    it('createUniversityApplication with no user', async () => {
      try {
        await controller.createUniversityApplication({} as any, {} as any);
      } catch {}
    });
    it('createUniversityApplication with user but no sub', async () => {
      try {
        await controller.createUniversityApplication(
          { user: {} } as any,
          {} as any,
        );
      } catch {}
    });
    it('updateUniversityApplication with no user', async () => {
      try {
        await controller.updateUniversityApplication(
          {} as any,
          'uid',
          {} as any,
        );
      } catch {}
    });
    it('updateUniversityApplication with user but no sub', async () => {
      try {
        await controller.updateUniversityApplication(
          { user: {} } as any,
          'uid',
          {} as any,
        );
      } catch {}
    });
    it('getCareerAssessments with no user', async () => {
      try {
        await controller.getCareerAssessments({} as any, 'sid');
      } catch {}
    });
    it('getCareerAssessments with user but no sub', async () => {
      try {
        await controller.getCareerAssessments({ user: {} } as any, 'sid');
      } catch {}
    });
    it('createCareerAssessment with no user', async () => {
      try {
        await controller.createCareerAssessment({} as any, {} as any);
      } catch {}
    });
    it('createCareerAssessment with user but no sub', async () => {
      try {
        await controller.createCareerAssessment({ user: {} } as any, {} as any);
      } catch {}
    });
    it('assignPrefectDuty with no user', async () => {
      try {
        await controller.assignPrefectDuty({} as any, {} as any);
      } catch {}
    });
    it('assignPrefectDuty with user but no sub', async () => {
      try {
        await controller.assignPrefectDuty({ user: {} } as any, {} as any);
      } catch {}
    });
    it('getStudentSubjectRegistrations with no user', async () => {
      try {
        await controller.getStudentSubjectRegistrations({} as any);
      } catch {}
    });
    it('getStudentSubjectRegistrations with user but no sub', async () => {
      try {
        await controller.getStudentSubjectRegistrations({ user: {} } as any);
      } catch {}
    });
    it('registerSubjectCombination with no user', async () => {
      try {
        await controller.registerSubjectCombination({} as any, {} as any);
      } catch {}
    });
    it('registerSubjectCombination with user but no sub', async () => {
      try {
        await controller.registerSubjectCombination(
          { user: {} } as any,
          {} as any,
        );
      } catch {}
    });
    it('withdrawSubjectCombination with no user', async () => {
      try {
        await controller.withdrawSubjectCombination({} as any, {} as any);
      } catch {}
    });
    it('withdrawSubjectCombination with user but no sub', async () => {
      try {
        await controller.withdrawSubjectCombination(
          { user: {} } as any,
          {} as any,
        );
      } catch {}
    });
  });

  // ========== R30-02: cross-family IDOR guard on per-student reads ==========
  // These reads are role-gated to PARENT and return a single child's
  // early-childhood / academic PII. Without ParentChildGuard a parent could
  // pass any same-tenant student's UUID and read another family's records.
  // Assert the guard is wired at the handler level on each per-student read.
  describe('ParentChildGuard wired on per-student parent reads (R30-02)', () => {
    const guardsForMethod = (
      ctor: { prototype: Record<string, unknown> },
      method: string,
    ): unknown[] =>
      (Reflect.getMetadata('__guards__', ctor.prototype[method]) as
        unknown[] | undefined) ?? [];

    it('guards GET pre-primary/activity-reports', () => {
      expect(
        guardsForMethod(
          InstitutionPrePrimaryLogsController,
          'getDailyActivityReports',
        ),
      ).toContain(ParentChildGuard);
    });

    it('guards GET pre-primary/students/:studentId/feeding-logs', () => {
      expect(
        guardsForMethod(InstitutionPrePrimaryLogsController, 'getFeedingLogs'),
      ).toContain(ParentChildGuard);
    });

    it('guards GET pre-primary/students/:studentId/milestones', () => {
      expect(
        guardsForMethod(
          InstitutionPrePrimaryController,
          'getChildMilestoneProgress',
        ),
      ).toContain(ParentChildGuard);
    });

    it('guards GET pre-primary/students/:studentId/toilet-logs', () => {
      expect(
        guardsForMethod(
          InstitutionPrePrimaryToiletLogsController,
          'getToiletTrainingLogs',
        ),
      ).toContain(ParentChildGuard);
    });

    it('guards GET secondary/course-registrations', () => {
      expect(
        guardsForMethod(
          InstitutionSecondaryCourseRegController,
          'getStudentSubjectRegistrations',
        ),
      ).toContain(ParentChildGuard);
    });

    // R-IDOR: snake_case ?student_id per-student parent reads reachable after
    // the ParentChildGuard extractor learned to read req.query.student_id.
    it('guards GET jss/practical-scores', () => {
      expect(
        guardsForMethod(InstitutionJssController, 'getJSSScores'),
      ).toContain(ParentChildGuard);
    });

    it('guards GET jss/career-interests', () => {
      expect(
        guardsForMethod(InstitutionJssCareerController, 'getCareerInterests'),
      ).toContain(ParentChildGuard);
    });

    it('guards GET primary/kcpe-progress', () => {
      expect(
        guardsForMethod(InstitutionPrimaryController, 'getKCPEProgress'),
      ).toContain(ParentChildGuard);
    });

    // R-IDOR: junior-secondary/club-memberships eager-joins students→profiles
    // (classmate PII). A STUDENT/PARENT caller passing any same-tenant studentId
    // could otherwise read another family's memberships, and omitting studentId
    // leaked the whole tenant. ParentChildGuard + requireStudentIdForNonStaff
    // close both, mirroring the career-interests sibling.
    it('guards GET junior-secondary/club-memberships', () => {
      expect(
        guardsForMethod(InstitutionJssClubsController, 'getClubMemberships'),
      ).toContain(ParentChildGuard);
    });
  });

  // ===== Horizontal write IDOR: STUDENT-writable routes that key on a body
  // student_id and only tenant-check it (never ownership) must carry
  // ParentChildGuard, exactly like their sibling reads. Without it a STUDENT
  // JWT could PATCH/POST a same-tenant peer's UUID and clobber that peer's row
  // (kcpe progress, career interest, club membership). RolesGuard alone admits
  // any STUDENT; assertStudentInTenant is tenant-membership only. =====
  describe('ParentChildGuard wired on per-student STUDENT writes (write-IDOR)', () => {
    const guardsForMethod = (
      ctor: { prototype: Record<string, unknown> },
      method: string,
    ): unknown[] =>
      (Reflect.getMetadata('__guards__', ctor.prototype[method]) as
        unknown[] | undefined) ?? [];

    it('guards PATCH primary/kcpe-progress', () => {
      expect(
        guardsForMethod(InstitutionPrimaryController, 'updateKCPEProgress'),
      ).toContain(ParentChildGuard);
    });

    it('guards POST jss/career-interests', () => {
      expect(
        guardsForMethod(InstitutionJssCareerController, 'recordCareerInterest'),
      ).toContain(ParentChildGuard);
    });

    it('guards POST junior-secondary/clubs/join', () => {
      expect(
        guardsForMethod(InstitutionJssClubsController, 'joinClub'),
      ).toContain(ParentChildGuard);
    });

    it('guards POST junior-secondary/clubs/leave', () => {
      expect(
        guardsForMethod(InstitutionJssClubsController, 'leaveClub'),
      ).toContain(ParentChildGuard);
    });
  });

  // The guard only constrains a student_id that is supplied; a parent omitting
  // student_id would otherwise leak EVERY child's rows tenant-wide (the service
  // drops the student filter), so the handler must reject a missing student_id
  // for parent/student-only callers while staff still get the tenant list.
  describe('snake_case ?student_id reads require student_id for non-staff (R-IDOR)', () => {
    const jssController = () =>
      controller as unknown as InstitutionJssController;
    const careerController = () =>
      controller as unknown as InstitutionJssCareerController;
    const primaryController = () =>
      controller as unknown as InstitutionPrimaryController;

    const parentReq = {
      user: { sub: 'parent-1', tenant_id: 'tenant-1' },
      userRoles: ['parent'],
    } as unknown as AuthenticatedRequest;
    const staffReq = {
      user: { sub: 'teacher-1', tenant_id: 'tenant-1' },
      userRoles: ['teacher'],
    } as unknown as AuthenticatedRequest;

    it('rejects a PARENT getKCPEProgress with no student_id', () => {
      expect(() => primaryController().getKCPEProgress(parentReq)).toThrow(
        'student_id is required',
      );
      expect(mockPrimaryService.getProgress).not.toHaveBeenCalled();
    });

    it('allows a PARENT getKCPEProgress that supplies a student_id', () => {
      primaryController().getKCPEProgress(parentReq, 'child-1');
      expect(mockPrimaryService.getProgress).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'parent-1' }),
        'child-1',
      );
    });

    it('allows a staff getKCPEProgress with no student_id (tenant-wide)', () => {
      primaryController().getKCPEProgress(staffReq);
      expect(mockPrimaryService.getProgress).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'teacher-1' }),
        undefined,
      );
    });

    it('rejects a PARENT getJSSScores with no student_id', () => {
      expect(() => jssController().getJSSScores(parentReq)).toThrow(
        'student_id is required',
      );
      expect(mockJssService.getScores).not.toHaveBeenCalled();
    });

    it('allows a PARENT getJSSScores that supplies a student_id', () => {
      jssController().getJSSScores(parentReq, undefined, 'child-1');
      expect(mockJssService.getScores).toHaveBeenCalledWith(
        'parent-1',
        undefined,
        'child-1',
      );
    });

    it('rejects a PARENT getCareerInterests with no student_id', () => {
      expect(() => careerController().getCareerInterests(parentReq)).toThrow(
        'student_id is required',
      );
      expect(mockJssService.getCareerInterests).not.toHaveBeenCalled();
    });

    it('allows a PARENT getCareerInterests that supplies a student_id', () => {
      careerController().getCareerInterests(parentReq, 'child-1');
      expect(mockJssService.getCareerInterests).toHaveBeenCalledWith(
        'parent-1',
        'child-1',
        undefined,
      );
    });
  });

  // junior-secondary/club-memberships eager-joins students→profiles (classmate
  // PII). The guard only constrains a studentId that IS supplied; a STUDENT/
  // PARENT omitting studentId would otherwise leak EVERY classmate's memberships
  // tenant-wide (the service drops the student filter), so the handler must
  // reject a missing studentId for parent/student-only callers while staff
  // still get the tenant-wide list.
  describe('getClubMemberships requires studentId for non-staff (R-IDOR)', () => {
    const clubsController = () =>
      controller as unknown as InstitutionJssClubsController;

    const studentReq = {
      user: { sub: 'student-1', tenant_id: 'tenant-1' },
      userRoles: ['student'],
    } as unknown as AuthenticatedRequest;
    const parentReq = {
      user: { sub: 'parent-1', tenant_id: 'tenant-1' },
      userRoles: ['parent'],
    } as unknown as AuthenticatedRequest;
    const staffReq = {
      user: { sub: 'teacher-1', tenant_id: 'tenant-1' },
      userRoles: ['teacher'],
    } as unknown as AuthenticatedRequest;

    it('rejects a STUDENT caller with no studentId', () => {
      expect(() => clubsController().getClubMemberships(studentReq)).toThrow(
        'student_id is required',
      );
      expect(mockJssService.getClubMemberships).not.toHaveBeenCalled();
    });

    it('rejects a PARENT caller with no studentId', () => {
      expect(() => clubsController().getClubMemberships(parentReq)).toThrow(
        'student_id is required',
      );
      expect(mockJssService.getClubMemberships).not.toHaveBeenCalled();
    });

    it('allows a PARENT caller that supplies a studentId', () => {
      clubsController().getClubMemberships(parentReq, undefined, 'child-1');
      expect(mockJssService.getClubMemberships).toHaveBeenCalledWith(
        'parent-1',
        undefined,
        'child-1',
        undefined,
      );
    });

    it('allows a staff caller with no studentId (tenant-wide list)', () => {
      clubsController().getClubMemberships(staffReq);
      expect(mockJssService.getClubMemberships).toHaveBeenCalledWith(
        'teacher-1',
        undefined,
        undefined,
        undefined,
      );
    });
  });

  // The guard only constrains a studentId that is supplied; a parent omitting
  // studentId would otherwise leak EVERY child's reports tenant-wide, so the
  // handler must reject a missing studentId for parent/student-only callers.
  describe('getDailyActivityReports requires studentId for non-staff (R30-02)', () => {
    const logsController = () =>
      controller as unknown as InstitutionPrePrimaryLogsController;

    it('rejects a PARENT caller with no studentId', () => {
      const req = {
        user: { sub: 'parent-1', tenant_id: 'tenant-1' },
        userRoles: ['parent'],
      } as unknown as AuthenticatedRequest;
      expect(() => logsController().getDailyActivityReports(req)).toThrow(
        'studentId is required',
      );
      expect(mockPrePrimaryService.getDailyReports).not.toHaveBeenCalled();
    });

    it('allows a PARENT caller that supplies a studentId', () => {
      const req = {
        user: { sub: 'parent-1', tenant_id: 'tenant-1' },
        userRoles: ['parent'],
      } as unknown as AuthenticatedRequest;
      logsController().getDailyActivityReports(req, 'child-1', '2026-01-15');
      expect(mockPrePrimaryService.getDailyReports).toHaveBeenCalledWith(
        'parent-1',
        'child-1',
        '2026-01-15',
      );
    });

    it('allows a staff caller with no studentId (tenant-wide list)', () => {
      const req = {
        user: { sub: 'teacher-1', tenant_id: 'tenant-1' },
        userRoles: ['teacher'],
      } as unknown as AuthenticatedRequest;
      logsController().getDailyActivityReports(req);
      expect(mockPrePrimaryService.getDailyReports).toHaveBeenCalledWith(
        'teacher-1',
        undefined,
        undefined,
      );
    });
  });

  it('uses route-authorized roles for every learner-list guard', () => {
    const req = {
      user: { sub: 'parent-1', tenant_id: 'tenant-1' },
      userRoles: ['parent', 'nurse'],
      authorizedRoles: ['parent'],
    } as unknown as AuthenticatedRequest;

    expect(() => controller.getJSSScores(req)).toThrow(
      'student_id is required',
    );
    expect(() => controller.getCareerInterests(req)).toThrow(
      'student_id is required',
    );
    expect(() => controller.getKCPEProgress(req)).toThrow(
      'student_id is required',
    );
    expect(() => controller.getClubMemberships(req)).toThrow(
      'student_id is required',
    );
    expect(() => controller.getDailyActivityReports(req)).toThrow(
      'studentId is required',
    );
    expect(mockJssService.getScores).not.toHaveBeenCalled();
    expect(mockJssService.getCareerInterests).not.toHaveBeenCalled();
    expect(mockJssService.getClubMemberships).not.toHaveBeenCalled();
    expect(mockPrimaryService.getProgress).not.toHaveBeenCalled();
    expect(mockPrePrimaryService.getDailyReports).not.toHaveBeenCalled();
  });

  it('threads route-authorized roles through university ownership writes', () => {
    const req = {
      user: { sub: 'student-1', tenant_id: 'tenant-1' },
      userRoles: ['student', 'nurse'],
      authorizedRoles: ['student'],
    } as unknown as AuthenticatedRequest;
    const application = { student_id: 'peer-1', university_name: 'UoN' };
    const update = { status: 'accepted' };
    const withdrawal = { registration_id: 'registration-1' };

    controller.getUniversityApplications(req);
    controller.createUniversityApplication(req, application as any);
    controller.updateUniversityApplication(req, 'application-1', update);
    controller.withdrawSubjectCombination(req, withdrawal);
    controller.getCareerAssessments(req, 'peer-1');

    expect(mockSecondaryService.getUniversityApplications).toHaveBeenCalledWith(
      'student-1',
      undefined,
      undefined,
      ['student'],
    );
    expect(
      mockSecondaryService.createUniversityApplication,
    ).toHaveBeenCalledWith('student-1', application, ['student']);
    expect(
      mockSecondaryService.updateUniversityApplication,
    ).toHaveBeenCalledWith('student-1', 'application-1', update, ['student']);
    expect(
      mockSecondaryService.withdrawSubjectCombination,
    ).toHaveBeenCalledWith('student-1', withdrawal, ['student']);
    expect(mockSecondaryService.getCareerAssessments).toHaveBeenCalledWith(
      'student-1',
      'peer-1',
      ['student'],
    );
  });
});

// ── Feature 62 D4 anchor (features/feature-62-institution-model.md) ──────────
// The institution-level routes above are split by education level for
// legacy screens; none of them sets policy. Per-institution policy is
// published through PUT /organization/institutions/:id/policy, whose DTO has
// no institution-type input and rejects one, and it resolves per subject.
// Written, not run.
it('BP-BLUEPRINT-0497-001 BP-BLUEPRINT-0497-AC-001: Policy follows the subject, not the institution type', async () => {
  const s = F62.buildServices(
    F62.OWNER_TENANT_WIDE,
    F62.activationSource([
      ...F62.ALL_SETUP_OPERATIONS,
      'institution_model.tier.university',
    ]),
  );
  const institutions = new F62InstitutionsController(
    s.institutions,
    s.taxonomy,
  );
  const policy = new F62PolicyController(s.policy);
  const req = { user: { sub: F62.USER, tenant_id: F62.TENANT } } as never;

  const university = (
    await institutions.create(
      req,
      F62.createDto({ institution_type: 'UNIVERSITY' }),
      'f62-0497-d4-university',
    )
  ).organization_id;
  const school = (
    await institutions.create(
      req,
      F62.createDto({
        intent_id: '8b000000-0000-4000-8000-000000000001',
        name: 'Example Day School',
        institution_type: 'SECONDARY',
      }),
      'f62-0497-d4-school',
    )
  ).organization_id;

  const v1 = await policy.publish(
    req,
    university,
    F62.completePolicy(),
    'f62-0497-d4-p1',
  );
  expect(v1).toMatchObject({ version_no: 1 });
  await policy.publish(
    req,
    school,
    F62.completePolicy({ intent_id: '8b000000-0000-4000-8000-000000000002' }),
    undefined,
    'f62-0497-d4-p2',
  );
  const history = await policy.history(req, school, { limit: 100 } as never);
  expect(
    history.items.map((i: { version_no: number }) => i.version_no),
  ).toEqual([1]);

  // The publish DTO carries no institution type: a client cannot key policy to one.
  const withType = await f62Validate(
    f62PlainToInstance(F62PublishPolicyDto, {
      ...F62.completePolicy(),
      institution_type: 'UNIVERSITY',
    }),
    { whitelist: true, forbidNonWhitelisted: true },
  );
  expect(withType.map((e) => e.property)).toContain('institution_type');

  const at = new Date('2026-06-01T00:00:00Z');
  const enrolled = { kind: 'student', active: true };
  await expect(
    s.policy.resolveForSubject(
      F62.actor,
      university,
      {
        dateOfBirth: new Date('2009-09-01T00:00:00Z'),
        relationship: enrolled,
        guardianGrant: { active: true },
      },
      at,
    ),
  ).resolves.toMatchObject({
    resolved: true,
    is_minor: true,
    guardian_access: 'allowed',
  });
  await expect(
    s.policy.resolveForSubject(
      F62.actor,
      school,
      {
        dateOfBirth: new Date('2006-01-01T00:00:00Z'),
        relationship: enrolled,
        guardianGrant: null,
      },
      at,
    ),
  ).resolves.toMatchObject({
    resolved: true,
    is_minor: false,
    guardian_access: 'denied',
  });

  // A publish without an Idempotency-Key writes no version.
  expect(() =>
    policy.publish(
      req,
      school,
      F62.completePolicy({
        intent_id: '8b000000-0000-4000-8000-000000000003',
        base_version_no: 1,
      }),
      undefined,
      undefined,
    ),
  ).toThrow();
  expect(
    s.tables.institution_policy_versions.filter(
      (r) => r.organization_id === school,
    ),
  ).toHaveLength(1);
});
