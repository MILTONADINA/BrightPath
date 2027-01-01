import { plainToInstance as f62PlainToInstance } from 'class-transformer';
import { validate as f62Validate } from 'class-validator';
import { InstitutionModelPublishPolicyDto as F62PublishPolicyDto } from '../organization/dto/organization-institutions.dto';
import { OrganizationInstitutionPolicyController as F62PolicyController } from '../organization/organization-institution-policy.controller';
import { OrganizationInstitutionPolicyDraftsController as F62PolicyDraftsController } from '../organization/organization-institution-policy-drafts.controller';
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
        'user-1',
        'math',
      );
    });
  });

  describe('getKCPEProgress', () => {
    it('should call service with user sub and optional studentId', () => {
      controller.getKCPEProgress(mockReq(), 's1');
      expect(mockPrimaryService.getProgress).toHaveBeenCalledWith(
        'user-1',
        's1',
      );
    });
  });

  describe('updateKCPEProgress', () => {
    it('should call service with user sub and data', () => {
      const data = { module_id: 'm1', score: 85 } as any;
      controller.updateKCPEProgress(mockReq(), data);
      expect(mockPrimaryService.updateProgress).toHaveBeenCalledWith(
        'user-1',
        data,
      );
    });
  });

  describe('getKCPEStats', () => {
    it('should call service with user sub', () => {
      controller.getKCPEStats(mockReq());
      expect(mockPrimaryService.getStats).toHaveBeenCalledWith(
        'user-1',
        undefined,
      );
    });
  });

  describe('getReadingLevels', () => {
    it('should call service with user sub and optional classId', () => {
      controller.getReadingLevels(mockReq(), 'c1');
      expect(mockPrimaryService.getReadingLevels).toHaveBeenCalledWith(
        'user-1',
        'c1',
      );
    });
  });

  describe('recordReadingAssessment', () => {
    it('should call service with user sub and data', () => {
      const data = { student_id: 's1', level: 3 } as any;
      controller.recordReadingAssessment(mockReq(), data);
      expect(mockPrimaryService.recordReadingAssessment).toHaveBeenCalledWith(
        'user-1',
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
        'user-1',
        undefined,
      );
    });

    it('getKCPEModules with subject', () => {
      controller.getKCPEModules(mockReq(), 'Math');
      expect(mockPrimaryService.findAllModules).toHaveBeenCalledWith(
        'user-1',
        'Math',
      );
    });

    it('getKCPEProgress without studentId', () => {
      controller.getKCPEProgress(mockReq());
      expect(mockPrimaryService.getProgress).toHaveBeenCalledWith(
        'user-1',
        undefined,
      );
    });

    it('getReadingLevels without classId', () => {
      controller.getReadingLevels(mockReq());
      expect(mockPrimaryService.getReadingLevels).toHaveBeenCalledWith(
        'user-1',
        undefined,
      );
    });

    it('getReadingLevels with classId', () => {
      controller.getReadingLevels(mockReq(), 'c1');
      expect(mockPrimaryService.getReadingLevels).toHaveBeenCalledWith(
        'user-1',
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
        'user-1',
        'mathematics',
      );
    });

    it('getKCPEModules without subject', () => {
      controller.getKCPEModules(mockReq());
      expect(mockPrimaryService.findAllModules).toHaveBeenCalledWith(
        'user-1',
        undefined,
      );
    });

    // ── getKCPEProgress: with and without studentId ──
    it('getKCPEProgress with studentId', () => {
      controller.getKCPEProgress(mockReq(), 'stu-1');
      expect(mockPrimaryService.getProgress).toHaveBeenCalledWith(
        'user-1',
        'stu-1',
      );
    });

    it('getKCPEProgress without studentId', () => {
      controller.getKCPEProgress(mockReq());
      expect(mockPrimaryService.getProgress).toHaveBeenCalledWith(
        'user-1',
        undefined,
      );
    });

    // ── getReadingLevels: with and without classId ──
    it('getReadingLevels with classId', () => {
      controller.getReadingLevels(mockReq(), 'cls-1');
      expect(mockPrimaryService.getReadingLevels).toHaveBeenCalledWith(
        'user-1',
        'cls-1',
      );
    });

    it('getReadingLevels without classId', () => {
      controller.getReadingLevels(mockReq());
      expect(mockPrimaryService.getReadingLevels).toHaveBeenCalledWith(
        'user-1',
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

  it("getPrePrimaryAssessments — falsy tenant/sub — forwards exactly findAll with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getPrePrimaryAssessments, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          undefined,
        ]),
      [{ method: 'mockPrePrimaryService.findAll', args: [['', undefined]] }],
      true,
    );
  });

  it("createPrePrimaryAssessment — falsy tenant/sub — forwards exactly create with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.createPrePrimaryAssessment, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [{ method: 'mockPrePrimaryService.create', args: [['', {}]] }],
      true,
    );
  });

  it("getPrePrimaryStats — falsy tenant/sub — forwards exactly getStats with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getPrePrimaryStats, controller, [
          {
            user: { sub: '', tenant_id: null, id: null, tenantId: null },
          },
        ]),
      [{ method: 'mockPrePrimaryService.getStats', args: [['']] }],
      true,
    );
  });

  it("getActivePrePrimaryStudents — falsy tenant/sub — forwards exactly getActiveStudents with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getActivePrePrimaryStudents, controller, [
          {
            user: { sub: '', tenant_id: null, id: null, tenantId: null },
          },
        ]),
      [{ method: 'mockPrePrimaryService.getActiveStudents', args: [['']] }],
      true,
    );
  });

  it("getDevelopmentalMilestones — falsy tenant/sub — forwards exactly getMilestones with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getDevelopmentalMilestones, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          undefined,
        ]),
      [
        {
          method: 'mockPrePrimaryService.getMilestones',
          args: [['', undefined]],
        },
      ],
      true,
    );
  });

  it("getChildMilestoneProgress — falsy tenant/sub — forwards exactly getMilestoneProgress with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getChildMilestoneProgress, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          '00000000-0000-0000-0000-000000000001',
        ]),
      [
        {
          method: 'mockPrePrimaryService.getMilestoneProgress',
          args: [['', '00000000-0000-0000-0000-000000000001']],
        },
      ],
      true,
    );
  });

  it("recordMilestoneProgress — falsy tenant/sub — forwards exactly recordMilestoneProgress with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.recordMilestoneProgress, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [
        {
          method: 'mockPrePrimaryService.recordMilestoneProgress',
          args: [['', {}]],
        },
      ],
      true,
    );
  });

  it("getDailyActivityReports — falsy tenant/sub — forwards exactly getDailyReports with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getDailyActivityReports, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          undefined,
          undefined,
        ]),
      [
        {
          method: 'mockPrePrimaryService.getDailyReports',
          args: [['', undefined, undefined]],
        },
      ],
      true,
    );
  });

  it("createDailyActivityReport — falsy tenant/sub — forwards exactly createDailyReport with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.createDailyActivityReport, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [{ method: 'mockPrePrimaryService.createDailyReport', args: [['', {}]] }],
      true,
    );
  });

  it("recordFeedingLog — falsy tenant/sub — forwards exactly recordFeedingLog with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.recordFeedingLog, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [{ method: 'mockPrePrimaryService.recordFeedingLog', args: [['', {}]] }],
      true,
    );
  });

  it("getFeedingLogs — falsy tenant/sub — forwards exactly getFeedingLogs with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getFeedingLogs, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          '00000000-0000-0000-0000-000000000001',
        ]),
      [
        {
          method: 'mockPrePrimaryService.getFeedingLogs',
          args: [['', '00000000-0000-0000-0000-000000000001', undefined]],
        },
      ],
      true,
    );
  });

  it("recordNapLog — falsy tenant/sub — forwards exactly recordNapLog with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.recordNapLog, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [{ method: 'mockPrePrimaryService.recordNapLog', args: [['', {}]] }],
      true,
    );
  });

  it("getToiletTrainingLogs — falsy tenant/sub — forwards exactly getToiletLogs with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getToiletTrainingLogs, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          '00000000-0000-0000-0000-000000000001',
          undefined,
          undefined,
        ]),
      [
        {
          method: 'mockPrePrimaryService.getToiletLogs',
          args: [
            ['', '00000000-0000-0000-0000-000000000001', undefined, undefined],
          ],
        },
      ],
      true,
    );
  });

  it("recordToiletTrainingLog — falsy tenant/sub — forwards exactly recordToiletLog with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.recordToiletTrainingLog, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [{ method: 'mockPrePrimaryService.recordToiletLog', args: [['', {}]] }],
      true,
    );
  });

  it("getKCPEModules — falsy tenant/sub — forwards exactly findAllModules with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getKCPEModules, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          undefined,
        ]),
      [
        {
          method: 'mockPrimaryService.findAllModules',
          args: [['', undefined]],
        },
      ],
      true,
    );
  });

  it("getKCPEProgress — falsy tenant/sub — forwards exactly getProgress with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getKCPEProgress, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          undefined,
        ]),
      [{ method: 'mockPrimaryService.getProgress', args: [['', undefined]] }],
      true,
    );
  });

  it("updateKCPEProgress — falsy tenant/sub — forwards exactly updateProgress with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.updateKCPEProgress, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [{ method: 'mockPrimaryService.updateProgress', args: [['', {}]] }],
      true,
    );
  });

  it("getKCPEStats — falsy tenant/sub — forwards exactly getStats with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getKCPEStats, controller, [
          {
            user: { sub: '', tenant_id: null, id: null, tenantId: null },
          },
        ]),
      [{ method: 'mockPrimaryService.getStats', args: [['', undefined]] }],
      true,
    );
  });

  it("getJSSAssessments — falsy tenant/sub — forwards exactly findAllAssessments with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getJSSAssessments, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          undefined,
        ]),
      [
        {
          method: 'mockJssService.findAllAssessments',
          args: [['', undefined]],
        },
      ],
      true,
    );
  });

  it("createJSSAssessment — falsy tenant/sub — forwards exactly createAssessment with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.createJSSAssessment, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [{ method: 'mockJssService.createAssessment', args: [['', {}]] }],
      true,
    );
  });

  it("getSubjectPathways — falsy tenant/sub — forwards exactly getSubjectPathways with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getSubjectPathways, controller, [
          {
            user: { sub: '', tenant_id: null, id: null, tenantId: null },
          },
        ]),
      [
        {
          method: 'mockJssService.getSubjectPathways',
          args: [['', 1, 25, undefined]],
        },
      ],
      true,
    );
  });

  it("getJSSScores — falsy tenant/sub — forwards exactly getScores with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getJSSScores, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          undefined,
          undefined,
        ]),
      [
        {
          method: 'mockJssService.getScores',
          args: [['', undefined, undefined]],
        },
      ],
      true,
    );
  });

  it("recordJSSScore — falsy tenant/sub — forwards exactly recordScore with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.recordJSSScore, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [{ method: 'mockJssService.recordScore', args: [['', {}, undefined]] }],
      true,
    );
  });

  it("getCareerActivities — falsy tenant/sub — forwards exactly findAllCareerActivities with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getCareerActivities, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          undefined,
        ]),
      [
        {
          method: 'mockJssService.findAllCareerActivities',
          args: [['', undefined]],
        },
      ],
      true,
    );
  });

  it("createCareerActivity — falsy tenant/sub — forwards exactly createCareerActivity with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.createCareerActivity, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [{ method: 'mockJssService.createCareerActivity', args: [['', {}]] }],
      true,
    );
  });

  it("getCareerInterests — falsy tenant/sub — forwards exactly getCareerInterests with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getCareerInterests, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          undefined,
        ]),
      [
        {
          method: 'mockJssService.getCareerInterests',
          args: [['', undefined, undefined]],
        },
      ],
      true,
    );
  });

  it("recordCareerInterest — falsy tenant/sub — forwards exactly recordCareerInterest with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.recordCareerInterest, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [
        {
          method: 'mockJssService.recordCareerInterest',
          args: [['', {}, undefined]],
        },
      ],
      true,
    );
  });

  it("getFormStreams — falsy tenant/sub — forwards exactly getFormStreams with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getFormStreams, controller, [
          {
            user: { sub: '', tenant_id: null, id: null, tenantId: null },
          },
        ]),
      [{ method: 'mockSecondaryService.getFormStreams', args: [['']] }],
      true,
    );
  });

  it("getFormRankings — falsy tenant/sub — forwards exactly getFormRankings with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getFormRankings, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          undefined,
          undefined,
          undefined,
          undefined,
        ]),
      [
        {
          method: 'mockSecondaryService.getFormRankings',
          args: [['', undefined, undefined, undefined, undefined]],
        },
      ],
      true,
    );
  });

  it("getSubjectCombinations — falsy tenant/sub — forwards exactly getSubjectCombinations with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getSubjectCombinations, controller, [
          {
            user: { sub: '', tenant_id: null, id: null, tenantId: null },
          },
        ]),
      [{ method: 'mockSecondaryService.getSubjectCombinations', args: [['']] }],
      true,
    );
  });

  it("createSubjectCombination — falsy tenant/sub — forwards exactly createSubjectCombination with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.createSubjectCombination, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [
        {
          method: 'mockSecondaryService.createSubjectCombination',
          args: [['', {}]],
        },
      ],
      true,
    );
  });

  it("getPrefectBoard — falsy tenant/sub — forwards exactly getPrefectBoard with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getPrefectBoard, controller, [
          {
            user: { sub: '', tenant_id: null, id: null, tenantId: null },
          },
        ]),
      [{ method: 'mockSecondaryService.getPrefectBoard', args: [['']] }],
      true,
    );
  });

  it("appointPrefect — falsy tenant/sub — forwards exactly appointPrefect with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.appointPrefect, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [{ method: 'mockSecondaryService.appointPrefect', args: [['', {}]] }],
      true,
    );
  });

  it("removePrefect — falsy tenant/sub — forwards exactly removePrefect with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.removePrefect, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          '00000000-0000-0000-0000-000000000001',
        ]),
      [
        {
          method: 'mockSecondaryService.removePrefect',
          args: [['', '00000000-0000-0000-0000-000000000001']],
        },
      ],
      true,
    );
  });

  it("getPrefectDutyRoster — falsy tenant/sub — forwards exactly getPrefectDutyRoster with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getPrefectDutyRoster, controller, [
          {
            user: { sub: '', tenant_id: null, id: null, tenantId: null },
          },
        ]),
      [{ method: 'mockSecondaryService.getPrefectDutyRoster', args: [['']] }],
      true,
    );
  });

  it("getReadingLevels — falsy tenant/sub — forwards exactly getReadingLevels with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getReadingLevels, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          undefined,
        ]),
      [
        {
          method: 'mockPrimaryService.getReadingLevels',
          args: [['', undefined]],
        },
      ],
      true,
    );
  });

  it("recordReadingAssessment — falsy tenant/sub — forwards exactly recordReadingAssessment with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.recordReadingAssessment, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [
        {
          method: 'mockPrimaryService.recordReadingAssessment',
          args: [['', {}]],
        },
      ],
      true,
    );
  });

  it("getStudentClubs — falsy tenant/sub — forwards exactly getClubs with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getStudentClubs, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          undefined,
        ]),
      [
        {
          method: 'mockJssService.getClubs',
          args: [['', undefined, 1, 25, undefined, undefined]],
        },
      ],
      true,
    );
  });

  it("getClubMemberships — falsy tenant/sub — forwards exactly getClubMemberships with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getClubMemberships, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          undefined,
          undefined,
        ]),
      [
        {
          method: 'mockJssService.getClubMemberships',
          args: [['', undefined, undefined, undefined]],
        },
      ],
      true,
    );
  });

  it("joinClub — falsy tenant/sub — forwards exactly joinClub with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.joinClub, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [{ method: 'mockJssService.joinClub', args: [['', {}, undefined]] }],
      true,
    );
  });

  it("createClub — falsy tenant/sub — forwards exactly createClub with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.createClub, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [{ method: 'mockJssService.createClub', args: [['', {}, undefined]] }],
      true,
    );
  });

  it("updateClub — falsy tenant/sub — forwards exactly updateClub with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.updateClub, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          '00000000-0000-0000-0000-000000000001',
          {},
        ]),
      [
        {
          method: 'mockJssService.updateClub',
          args: [['', '00000000-0000-0000-0000-000000000001', {}, undefined]],
        },
      ],
      true,
    );
  });

  it("deleteClub — falsy tenant/sub — forwards exactly deleteClub with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.deleteClub, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          '00000000-0000-0000-0000-000000000001',
        ]),
      [
        {
          method: 'mockJssService.deleteClub',
          args: [['', '00000000-0000-0000-0000-000000000001', undefined]],
        },
      ],
      true,
    );
  });

  it("leaveClub — falsy tenant/sub — forwards exactly leaveClub with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.leaveClub, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [{ method: 'mockJssService.leaveClub', args: [['', {}, undefined]] }],
      true,
    );
  });

  it("getUniversityApplications — falsy tenant/sub — forwards exactly getUniversityApplications with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getUniversityApplications, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          undefined,
          undefined,
        ]),
      [
        {
          method: 'mockSecondaryService.getUniversityApplications',
          args: [['', undefined, undefined, undefined]],
        },
      ],
      true,
    );
  });

  it("createUniversityApplication — falsy tenant/sub — forwards exactly createUniversityApplication with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.createUniversityApplication, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [
        {
          method: 'mockSecondaryService.createUniversityApplication',
          args: [['', {}, undefined]],
        },
      ],
      true,
    );
  });

  it("updateUniversityApplication — falsy tenant/sub — forwards exactly updateUniversityApplication with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.updateUniversityApplication, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          '00000000-0000-0000-0000-000000000001',
          {},
        ]),
      [
        {
          method: 'mockSecondaryService.updateUniversityApplication',
          args: [['', '00000000-0000-0000-0000-000000000001', {}, undefined]],
        },
      ],
      true,
    );
  });

  it("getCareerAssessments — falsy tenant/sub — forwards exactly getCareerAssessments with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getCareerAssessments, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          '00000000-0000-0000-0000-000000000001',
        ]),
      [
        {
          method: 'mockSecondaryService.getCareerAssessments',
          args: [['', '00000000-0000-0000-0000-000000000001', undefined]],
        },
      ],
      true,
    );
  });

  it("createCareerAssessment — falsy tenant/sub — forwards exactly createCareerAssessment with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.createCareerAssessment, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [
        {
          method: 'mockSecondaryService.createCareerAssessment',
          args: [['', {}]],
        },
      ],
      true,
    );
  });

  it("assignPrefectDuty — falsy tenant/sub — forwards exactly assignPrefectDuty with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.assignPrefectDuty, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [{ method: 'mockSecondaryService.assignPrefectDuty', args: [['', {}]] }],
      true,
    );
  });

  it("getStudentSubjectRegistrations — falsy tenant/sub — forwards exactly getStudentSubjectRegistrations with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getStudentSubjectRegistrations, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          undefined,
        ]),
      [
        {
          method: 'mockSecondaryService.getStudentSubjectRegistrations',
          args: [['', undefined, undefined]],
        },
      ],
      true,
    );
  });

  it("registerSubjectCombination — falsy tenant/sub — forwards exactly registerSubjectCombination with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.registerSubjectCombination, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [
        {
          method: 'mockSecondaryService.registerSubjectCombination',
          args: [['', {}, undefined]],
        },
      ],
      true,
    );
  });

  it("withdrawSubjectCombination — falsy tenant/sub — forwards exactly withdrawSubjectCombination with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.withdrawSubjectCombination, controller, [
          { user: { sub: '', tenant_id: null, id: null, tenantId: null } },
          {},
        ]),
      [
        {
          method: 'mockSecondaryService.withdrawSubjectCombination',
          args: [['', {}, undefined]],
        },
      ],
      true,
    );
  });

  // ========== NULL-USER BRANCH COVERAGE ==========
  // Tests with {} as any hit req.user?.x where user is undefined (?.  falsy arm)
  // Tests with { user: {} } as any hit req.user?.x ?? '' where x is undefined (?? falsy arm)
  describe('null-user branch coverage — ?.  and ?? falsy arms', () => {
    it('getPrePrimaryAssessments with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getPrePrimaryAssessments, controller, [{}]),
        TypeError,
      );
    });
    it("getPrePrimaryAssessments with user but no sub — forwards exactly findAll with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getPrePrimaryAssessments, controller, [
            { user: {} },
          ]),
        [
          {
            method: 'mockPrePrimaryService.findAll',
            args: [[undefined, undefined]],
          },
        ],
        true,
      );
    });
    it('createPrePrimaryAssessment with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.createPrePrimaryAssessment, controller, [
            {},
            {},
          ]),
        TypeError,
      );
    });
    it("createPrePrimaryAssessment with user but no sub — forwards exactly create with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.createPrePrimaryAssessment, controller, [
            { user: {} },
            {},
          ]),
        [{ method: 'mockPrePrimaryService.create', args: [[undefined, {}]] }],
        true,
      );
    });
    it('getPrePrimaryStats with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getPrePrimaryStats, controller, [{}]),
        TypeError,
      );
    });
    it("getPrePrimaryStats with user but no sub — forwards exactly getStats with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getPrePrimaryStats, controller, [
            { user: {} },
          ]),
        [{ method: 'mockPrePrimaryService.getStats', args: [[undefined]] }],
        true,
      );
    });
    it('getActivePrePrimaryStudents with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getActivePrePrimaryStudents, controller, [
            {},
          ]),
        TypeError,
      );
    });
    it("getActivePrePrimaryStudents with user but no sub — forwards exactly getActiveStudents with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getActivePrePrimaryStudents, controller, [
            { user: {} },
          ]),
        [
          {
            method: 'mockPrePrimaryService.getActiveStudents',
            args: [[undefined]],
          },
        ],
        true,
      );
    });
    it('getDevelopmentalMilestones with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getDevelopmentalMilestones, controller, [
            {},
          ]),
        TypeError,
      );
    });
    it("getDevelopmentalMilestones with user but no sub — forwards exactly getMilestones with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getDevelopmentalMilestones, controller, [
            { user: {} },
          ]),
        [
          {
            method: 'mockPrePrimaryService.getMilestones',
            args: [[undefined, undefined]],
          },
        ],
        true,
      );
    });
    it('getChildMilestoneProgress with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getChildMilestoneProgress, controller, [
            {},
            'sid',
          ]),
        TypeError,
      );
    });
    it("getChildMilestoneProgress with user but no sub — forwards exactly getMilestoneProgress with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getChildMilestoneProgress, controller, [
            { user: {} },
            'sid',
          ]),
        [
          {
            method: 'mockPrePrimaryService.getMilestoneProgress',
            args: [[undefined, 'sid']],
          },
        ],
        true,
      );
    });
    it('recordMilestoneProgress with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.recordMilestoneProgress, controller, [
            {},
            {},
          ]),
        TypeError,
      );
    });
    it("recordMilestoneProgress with user but no sub — forwards exactly recordMilestoneProgress with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.recordMilestoneProgress, controller, [
            { user: {} },
            {},
          ]),
        [
          {
            method: 'mockPrePrimaryService.recordMilestoneProgress',
            args: [[undefined, {}]],
          },
        ],
        true,
      );
    });
    it('getDailyActivityReports with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getDailyActivityReports, controller, [{}]),
        TypeError,
      );
    });
    it("getDailyActivityReports with user but no sub — forwards exactly getDailyReports with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getDailyActivityReports, controller, [
            { user: {} },
          ]),
        [
          {
            method: 'mockPrePrimaryService.getDailyReports',
            args: [[undefined, undefined, undefined]],
          },
        ],
        true,
      );
    });
    it('createDailyActivityReport with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.createDailyActivityReport, controller, [
            {},
            {},
          ]),
        TypeError,
      );
    });
    it("createDailyActivityReport with user but no sub — forwards exactly createDailyReport with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.createDailyActivityReport, controller, [
            { user: {} },
            {},
          ]),
        [
          {
            method: 'mockPrePrimaryService.createDailyReport',
            args: [[undefined, {}]],
          },
        ],
        true,
      );
    });
    it('recordFeedingLog with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.recordFeedingLog, controller, [{}, {}]),
        TypeError,
      );
    });
    it("recordFeedingLog with user but no sub — forwards exactly recordFeedingLog with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.recordFeedingLog, controller, [
            { user: {} },
            {},
          ]),
        [
          {
            method: 'mockPrePrimaryService.recordFeedingLog',
            args: [[undefined, {}]],
          },
        ],
        true,
      );
    });
    it('getFeedingLogs with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getFeedingLogs, controller, [{}, 'sid']),
        TypeError,
      );
    });
    it("getFeedingLogs with user but no sub — forwards exactly getFeedingLogs with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getFeedingLogs, controller, [
            { user: {} },
            'sid',
          ]),
        [
          {
            method: 'mockPrePrimaryService.getFeedingLogs',
            args: [[undefined, 'sid', undefined]],
          },
        ],
        true,
      );
    });
    it('recordNapLog with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.recordNapLog, controller, [{}, {}]),
        TypeError,
      );
    });
    it("recordNapLog with user but no sub — forwards exactly recordNapLog with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.recordNapLog, controller, [
            { user: {} },
            {},
          ]),
        [
          {
            method: 'mockPrePrimaryService.recordNapLog',
            args: [[undefined, {}]],
          },
        ],
        true,
      );
    });
    it('getToiletTrainingLogs with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getToiletTrainingLogs, controller, [
            {},
            'sid',
          ]),
        TypeError,
      );
    });
    it("getToiletTrainingLogs with user but no sub — forwards exactly getToiletLogs with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getToiletTrainingLogs, controller, [
            { user: {} },
            'sid',
          ]),
        [
          {
            method: 'mockPrePrimaryService.getToiletLogs',
            args: [[undefined, 'sid', undefined, undefined]],
          },
        ],
        true,
      );
    });
    it('recordToiletTrainingLog with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.recordToiletTrainingLog, controller, [
            {},
            {},
          ]),
        TypeError,
      );
    });
    it("recordToiletTrainingLog with user but no sub — forwards exactly recordToiletLog with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.recordToiletTrainingLog, controller, [
            { user: {} },
            {},
          ]),
        [
          {
            method: 'mockPrePrimaryService.recordToiletLog',
            args: [[undefined, {}]],
          },
        ],
        true,
      );
    });
    it('getKCPEModules with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getKCPEModules, controller, [{}]),
        TypeError,
      );
    });
    it("getKCPEModules with user but no sub — forwards exactly findAllModules with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getKCPEModules, controller, [{ user: {} }]),
        [
          {
            method: 'mockPrimaryService.findAllModules',
            args: [[undefined, undefined]],
          },
        ],
        true,
      );
    });
    it('getKCPEProgress with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getKCPEProgress, controller, [{}]),
        TypeError,
      );
    });
    it("getKCPEProgress with user but no sub — forwards exactly getProgress with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getKCPEProgress, controller, [{ user: {} }]),
        [
          {
            method: 'mockPrimaryService.getProgress',
            args: [[undefined, undefined]],
          },
        ],
        true,
      );
    });
    it('updateKCPEProgress with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.updateKCPEProgress, controller, [{}, {}]),
        TypeError,
      );
    });
    it("updateKCPEProgress with user but no sub — forwards exactly updateProgress with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.updateKCPEProgress, controller, [
            { user: {} },
            {},
          ]),
        [
          {
            method: 'mockPrimaryService.updateProgress',
            args: [[undefined, {}]],
          },
        ],
        true,
      );
    });
    it('getKCPEStats with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getKCPEStats, controller, [{}]),
        TypeError,
      );
    });
    it("getKCPEStats with user but no sub — forwards exactly getStats with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getKCPEStats, controller, [{ user: {} }]),
        [
          {
            method: 'mockPrimaryService.getStats',
            args: [[undefined, undefined]],
          },
        ],
        true,
      );
    });
    it('getJSSAssessments with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getJSSAssessments, controller, [{}]),
        TypeError,
      );
    });
    it("getJSSAssessments with user but no sub — forwards exactly findAllAssessments with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getJSSAssessments, controller, [
            { user: {} },
          ]),
        [
          {
            method: 'mockJssService.findAllAssessments',
            args: [[undefined, undefined]],
          },
        ],
        true,
      );
    });
    it('createJSSAssessment with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.createJSSAssessment, controller, [{}, {}]),
        TypeError,
      );
    });
    it("createJSSAssessment with user but no sub — forwards exactly createAssessment with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.createJSSAssessment, controller, [
            { user: {} },
            {},
          ]),
        [
          {
            method: 'mockJssService.createAssessment',
            args: [[undefined, {}]],
          },
        ],
        true,
      );
    });
    it('getSubjectPathways with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getSubjectPathways, controller, [{}]),
        TypeError,
      );
    });
    it("getSubjectPathways with user but no sub — forwards exactly getSubjectPathways with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getSubjectPathways, controller, [
            { user: {} },
          ]),
        [
          {
            method: 'mockJssService.getSubjectPathways',
            args: [[undefined, 1, 25, undefined]],
          },
        ],
        true,
      );
    });
    it('getJSSScores with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getJSSScores, controller, [{}]),
        TypeError,
      );
    });
    it("getJSSScores with user but no sub — forwards exactly getScores with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getJSSScores, controller, [{ user: {} }]),
        [
          {
            method: 'mockJssService.getScores',
            args: [[undefined, undefined, undefined]],
          },
        ],
        true,
      );
    });
    it('recordJSSScore with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.recordJSSScore, controller, [{}, {}]),
        TypeError,
      );
    });
    it("recordJSSScore with user but no sub — forwards exactly recordScore with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.recordJSSScore, controller, [
            { user: {} },
            {},
          ]),
        [
          {
            method: 'mockJssService.recordScore',
            args: [[undefined, {}, undefined]],
          },
        ],
        true,
      );
    });
    it('getCareerActivities with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getCareerActivities, controller, [{}]),
        TypeError,
      );
    });
    it("getCareerActivities with user but no sub — forwards exactly findAllCareerActivities with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getCareerActivities, controller, [
            { user: {} },
          ]),
        [
          {
            method: 'mockJssService.findAllCareerActivities',
            args: [[undefined, undefined]],
          },
        ],
        true,
      );
    });
    it('createCareerActivity with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.createCareerActivity, controller, [{}, {}]),
        TypeError,
      );
    });
    it("createCareerActivity with user but no sub — forwards exactly createCareerActivity with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.createCareerActivity, controller, [
            { user: {} },
            {},
          ]),
        [
          {
            method: 'mockJssService.createCareerActivity',
            args: [[undefined, {}]],
          },
        ],
        true,
      );
    });
    it('getCareerInterests with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getCareerInterests, controller, [{}]),
        TypeError,
      );
    });
    it("getCareerInterests with user but no sub — forwards exactly getCareerInterests with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getCareerInterests, controller, [
            { user: {} },
          ]),
        [
          {
            method: 'mockJssService.getCareerInterests',
            args: [[undefined, undefined, undefined]],
          },
        ],
        true,
      );
    });
    it('recordCareerInterest with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.recordCareerInterest, controller, [{}, {}]),
        TypeError,
      );
    });
    it("recordCareerInterest with user but no sub — forwards exactly recordCareerInterest with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.recordCareerInterest, controller, [
            { user: {} },
            {},
          ]),
        [
          {
            method: 'mockJssService.recordCareerInterest',
            args: [[undefined, {}, undefined]],
          },
        ],
        true,
      );
    });
    it('getFormStreams with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getFormStreams, controller, [{}]),
        TypeError,
      );
    });
    it("getFormStreams with user but no sub — forwards exactly getFormStreams with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getFormStreams, controller, [{ user: {} }]),
        [
          {
            method: 'mockSecondaryService.getFormStreams',
            args: [[undefined]],
          },
        ],
        true,
      );
    });
    it('getFormRankings with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getFormRankings, controller, [{}]),
        TypeError,
      );
    });
    it("getFormRankings with user but no sub — forwards exactly getFormRankings with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getFormRankings, controller, [{ user: {} }]),
        [
          {
            method: 'mockSecondaryService.getFormRankings',
            args: [[undefined, undefined, undefined, undefined, undefined]],
          },
        ],
        true,
      );
    });
    it('getSubjectCombinations with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getSubjectCombinations, controller, [{}]),
        TypeError,
      );
    });
    it("getSubjectCombinations with user but no sub — forwards exactly getSubjectCombinations with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getSubjectCombinations, controller, [
            { user: {} },
          ]),
        [
          {
            method: 'mockSecondaryService.getSubjectCombinations',
            args: [[undefined]],
          },
        ],
        true,
      );
    });
    it('createSubjectCombination with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.createSubjectCombination, controller, [
            {},
            {},
          ]),
        TypeError,
      );
    });
    it("createSubjectCombination with user but no sub — forwards exactly createSubjectCombination with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.createSubjectCombination, controller, [
            { user: {} },
            {},
          ]),
        [
          {
            method: 'mockSecondaryService.createSubjectCombination',
            args: [[undefined, {}]],
          },
        ],
        true,
      );
    });
    it('getPrefectBoard with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getPrefectBoard, controller, [{}]),
        TypeError,
      );
    });
    it("getPrefectBoard with user but no sub — forwards exactly getPrefectBoard with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getPrefectBoard, controller, [{ user: {} }]),
        [
          {
            method: 'mockSecondaryService.getPrefectBoard',
            args: [[undefined]],
          },
        ],
        true,
      );
    });
    it('appointPrefect with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.appointPrefect, controller, [{}, {}]),
        TypeError,
      );
    });
    it("appointPrefect with user but no sub — forwards exactly appointPrefect with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.appointPrefect, controller, [
            { user: {} },
            {},
          ]),
        [
          {
            method: 'mockSecondaryService.appointPrefect',
            args: [[undefined, {}]],
          },
        ],
        true,
      );
    });
    it('removePrefect with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.removePrefect, controller, [{}, 'pid']),
        TypeError,
      );
    });
    it("removePrefect with user but no sub — forwards exactly removePrefect with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.removePrefect, controller, [
            { user: {} },
            'pid',
          ]),
        [
          {
            method: 'mockSecondaryService.removePrefect',
            args: [[undefined, 'pid']],
          },
        ],
        true,
      );
    });
    it('getPrefectDutyRoster with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getPrefectDutyRoster, controller, [{}]),
        TypeError,
      );
    });
    it("getPrefectDutyRoster with user but no sub — forwards exactly getPrefectDutyRoster with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getPrefectDutyRoster, controller, [
            { user: {} },
          ]),
        [
          {
            method: 'mockSecondaryService.getPrefectDutyRoster',
            args: [[undefined]],
          },
        ],
        true,
      );
    });
    it('getReadingLevels with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getReadingLevels, controller, [{}]),
        TypeError,
      );
    });
    it("getReadingLevels with user but no sub — forwards exactly getReadingLevels with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getReadingLevels, controller, [
            { user: {} },
          ]),
        [
          {
            method: 'mockPrimaryService.getReadingLevels',
            args: [[undefined, undefined]],
          },
        ],
        true,
      );
    });
    it('recordReadingAssessment with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.recordReadingAssessment, controller, [
            {},
            {},
          ]),
        TypeError,
      );
    });
    it("recordReadingAssessment with user but no sub — forwards exactly recordReadingAssessment with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.recordReadingAssessment, controller, [
            { user: {} },
            {},
          ]),
        [
          {
            method: 'mockPrimaryService.recordReadingAssessment',
            args: [[undefined, {}]],
          },
        ],
        true,
      );
    });
    it('getStudentClubs with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getStudentClubs, controller, [{}]),
        TypeError,
      );
    });
    it("getStudentClubs with user but no sub — forwards exactly getClubs with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getStudentClubs, controller, [{ user: {} }]),
        [
          {
            method: 'mockJssService.getClubs',
            args: [[undefined, undefined, 1, 25, undefined, undefined]],
          },
        ],
        true,
      );
    });
    it('getClubMemberships with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.getClubMemberships, controller, [{}]),
        TypeError,
      );
    });
    it("getClubMemberships with user but no sub — forwards exactly getClubMemberships with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getClubMemberships, controller, [
            { user: {} },
          ]),
        [
          {
            method: 'mockJssService.getClubMemberships',
            args: [[undefined, undefined, undefined, undefined]],
          },
        ],
        true,
      );
    });
    it('joinClub with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.joinClub, controller, [{}, {}]),
        TypeError,
      );
    });
    it("joinClub with user but no sub — forwards exactly joinClub with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.joinClub, controller, [{ user: {} }, {}]),
        [
          {
            method: 'mockJssService.joinClub',
            args: [[undefined, {}, undefined]],
          },
        ],
        true,
      );
    });
    it('createClub with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.createClub, controller, [{}, {}]),
        TypeError,
      );
    });
    it("createClub with user but no sub — forwards exactly createClub with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.createClub, controller, [{ user: {} }, {}]),
        [
          {
            method: 'mockJssService.createClub',
            args: [[undefined, {}, undefined]],
          },
        ],
        true,
      );
    });
    it('updateClub with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.updateClub, controller, [{}, 'cid', {}]),
        TypeError,
      );
    });
    it("updateClub with user but no sub — forwards exactly updateClub with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.updateClub, controller, [
            { user: {} },
            'cid',
            {},
          ]),
        [
          {
            method: 'mockJssService.updateClub',
            args: [[undefined, 'cid', {}, undefined]],
          },
        ],
        true,
      );
    });
    it('deleteClub with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.deleteClub, controller, [{}, 'cid']),
        TypeError,
      );
    });
    it("deleteClub with user but no sub — forwards exactly deleteClub with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.deleteClub, controller, [
            { user: {} },
            'cid',
          ]),
        [
          {
            method: 'mockJssService.deleteClub',
            args: [[undefined, 'cid', undefined]],
          },
        ],
        true,
      );
    });
    it('leaveClub with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.leaveClub, controller, [{}, {}]),
        TypeError,
      );
    });
    it("leaveClub with user but no sub — forwards exactly leaveClub with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.leaveClub, controller, [{ user: {} }, {}]),
        [
          {
            method: 'mockJssService.leaveClub',
            args: [[undefined, {}, undefined]],
          },
        ],
        true,
      );
    });
    it('getUniversityApplications with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getUniversityApplications, controller, [{}]),
        TypeError,
      );
    });
    it("getUniversityApplications with user but no sub — forwards exactly getUniversityApplications with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getUniversityApplications, controller, [
            { user: {} },
          ]),
        [
          {
            method: 'mockSecondaryService.getUniversityApplications',
            args: [[undefined, undefined, undefined, undefined]],
          },
        ],
        true,
      );
    });
    it('createUniversityApplication with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.createUniversityApplication, controller, [
            {},
            {},
          ]),
        TypeError,
      );
    });
    it("createUniversityApplication with user but no sub — forwards exactly createUniversityApplication with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.createUniversityApplication, controller, [
            { user: {} },
            {},
          ]),
        [
          {
            method: 'mockSecondaryService.createUniversityApplication',
            args: [[undefined, {}, undefined]],
          },
        ],
        true,
      );
    });
    it('updateUniversityApplication with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.updateUniversityApplication, controller, [
            {},
            'uid',
            {},
          ]),
        TypeError,
      );
    });
    it("updateUniversityApplication with user but no sub — forwards exactly updateUniversityApplication with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.updateUniversityApplication, controller, [
            { user: {} },
            'uid',
            {},
          ]),
        [
          {
            method: 'mockSecondaryService.updateUniversityApplication',
            args: [[undefined, 'uid', {}, undefined]],
          },
        ],
        true,
      );
    });
    it('getCareerAssessments with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getCareerAssessments, controller, [
            {},
            'sid',
          ]),
        TypeError,
      );
    });
    it("getCareerAssessments with user but no sub — forwards exactly getCareerAssessments with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getCareerAssessments, controller, [
            { user: {} },
            'sid',
          ]),
        [
          {
            method: 'mockSecondaryService.getCareerAssessments',
            args: [[undefined, 'sid', undefined]],
          },
        ],
        true,
      );
    });
    it('createCareerAssessment with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.createCareerAssessment, controller, [
            {},
            {},
          ]),
        TypeError,
      );
    });
    it("createCareerAssessment with user but no sub — forwards exactly createCareerAssessment with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.createCareerAssessment, controller, [
            { user: {} },
            {},
          ]),
        [
          {
            method: 'mockSecondaryService.createCareerAssessment',
            args: [[undefined, {}]],
          },
        ],
        true,
      );
    });
    it('assignPrefectDuty with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () => Reflect.apply(controller.assignPrefectDuty, controller, [{}, {}]),
        TypeError,
      );
    });
    it("assignPrefectDuty with user but no sub — forwards exactly assignPrefectDuty with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.assignPrefectDuty, controller, [
            { user: {} },
            {},
          ]),
        [
          {
            method: 'mockSecondaryService.assignPrefectDuty',
            args: [[undefined, {}]],
          },
        ],
        true,
      );
    });
    it('getStudentSubjectRegistrations with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.getStudentSubjectRegistrations, controller, [
            {},
          ]),
        TypeError,
      );
    });
    it("getStudentSubjectRegistrations with user but no sub — forwards exactly getStudentSubjectRegistrations with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.getStudentSubjectRegistrations, controller, [
            { user: {} },
          ]),
        [
          {
            method: 'mockSecondaryService.getStudentSubjectRegistrations',
            args: [[undefined, undefined, undefined]],
          },
        ],
        true,
      );
    });
    it('registerSubjectCombination with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.registerSubjectCombination, controller, [
            {},
            {},
          ]),
        TypeError,
      );
    });
    it("registerSubjectCombination with user but no sub — forwards exactly registerSubjectCombination with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.registerSubjectCombination, controller, [
            { user: {} },
            {},
          ]),
        [
          {
            method: 'mockSecondaryService.registerSubjectCombination',
            args: [[undefined, {}, undefined]],
          },
        ],
        true,
      );
    });
    it('withdrawSubjectCombination with no user — crashes with TypeError before any service call (guards own the refusal)', async () => {
      await expectRefusedBeforeAnyService(
        () =>
          Reflect.apply(controller.withdrawSubjectCombination, controller, [
            {},
            {},
          ]),
        TypeError,
      );
    });
    it("withdrawSubjectCombination with user but no sub — forwards exactly withdrawSubjectCombination with the request's own values", async () => {
      await expectDelegatesExactly(
        () =>
          Reflect.apply(controller.withdrawSubjectCombination, controller, [
            { user: {} },
            {},
          ]),
        [
          {
            method: 'mockSecondaryService.withdrawSubjectCombination',
            args: [[undefined, {}, undefined]],
          },
        ],
        true,
      );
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
        'parent-1',
        'child-1',
      );
    });

    it('allows a staff getKCPEProgress with no student_id (tenant-wide)', () => {
      primaryController().getKCPEProgress(staffReq);
      expect(mockPrimaryService.getProgress).toHaveBeenCalledWith(
        'teacher-1',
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

  const serviceMockBags = (): Record<string, object> => ({
    mockPrePrimaryService,
    mockPrimaryService,
    mockJssService,
    mockSecondaryService,
  });
  const mocksIn = (
    value: object,
    path: string,
    depth: number,
  ): [string, jest.Mock][] =>
    Object.entries(value).flatMap(([key, v]): [string, jest.Mock][] =>
      jest.isMockFunction(v)
        ? [[path + '.' + key, v]]
        : v && typeof v === 'object' && depth < 2
          ? mocksIn(v, path + '.' + key, depth + 1)
          : [],
    );
  const allServiceMocks = (): [string, jest.Mock][] =>
    Object.entries(serviceMockBags()).flatMap(([bag, value]) =>
      mocksIn(value, bag, 0),
    );
  const calledServiceMocks = (): { method: string; args: unknown[][] }[] =>
    allServiceMocks()
      .filter(([, m]) => m.mock.calls.length > 0)
      .map(([method, m]) => ({ method, args: m.mock.calls }));
  /** The malformed request is refused with `error` and no service (hence no Prisma call) runs. */
  async function expectRefusedBeforeAnyService(
    call: () => unknown,
    error: new (...args: never[]) => Error,
  ): Promise<void> {
    // An empty list would make the last line unable to fail.
    expect(allServiceMocks().length).toBeGreaterThan(0);
    allServiceMocks().forEach(([, m]) => m.mockClear());
    await expect(Promise.resolve().then(call)).rejects.toThrow(error);
    expect(calledServiceMocks()).toEqual([]);
  }
  /** The controller forwards exactly these service calls (identity, tenant and arguments unchanged). */
  async function expectDelegatesExactly(
    call: () => unknown,
    expected: { method: string; args: unknown[][] }[],
    passthrough: boolean,
  ): Promise<void> {
    const sentinel = { sentinel: 'service-result' };
    const mocks = new Map(allServiceMocks());
    mocks.forEach((m) => m.mockClear());
    for (const e of expected)
      mocks.get(e.method)?.mockReturnValueOnce(sentinel);
    const result = await Promise.resolve().then(call);
    expect(calledServiceMocks()).toEqual(expected);
    if (passthrough) expect(result).toBe(sentinel);
  }
});

// ── Feature 62 D4 anchor (features/feature-62-institution-model.md) ──────────
// The institution-level routes above are split by education level for
// legacy screens; none of them sets policy. Per-institution policy is
// drafted and published through /organization/institutions/:id/policy/*, whose
// DTO has no institution-type input and rejects one, and it resolves per subject.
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

  const v1 = await s.policy.publish(
    F62.actor,
    university,
    F62.completePolicy(),
    'f62-0497-d4-p1',
  );
  expect(v1).toMatchObject({ version_no: 1 });
  await s.policy.publish(
    F62.actor,
    school,
    F62.completePolicy({ intent_id: '8b000000-0000-4000-8000-000000000002' }),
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
  const drafts = new F62PolicyDraftsController({} as never, {} as never);
  expect(() =>
    drafts.publishPolicy(
      req,
      school,
      {
        intent_id: '8b000000-0000-4000-8000-000000000003',
        draft_id: '8b000000-0000-4000-8000-000000000004',
        draft_no: 1,
      },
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
