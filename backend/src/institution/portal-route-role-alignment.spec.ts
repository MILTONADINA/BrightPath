import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { ClassesController } from '../classes/classes.controller';
import { ExamTimetableSlotsController } from '../exams/exam-timetable-slots.controller';
import { LibraryResourcesController } from '../library/library-resources.controller';
import { TeacherAssessmentsController } from '../teacher/teacher-assessments.controller';
import { TeacherGradesController } from '../teacher/teacher-grades.controller';
import { InstitutionJssCareerController } from './institution-jss-career.controller';
import { InstitutionJssClubsController } from './institution-jss-clubs.controller';
import { InstitutionJssController } from './institution-jss.controller';
import { InstitutionPrePrimaryLogsController } from './institution-pre-primary-logs.controller';
import { InstitutionPrePrimaryToiletLogsController } from './institution-pre-primary-toilet-logs.controller';
import { InstitutionPrePrimaryController } from './institution-pre-primary.controller';
import { InstitutionPrimaryHomeworkController } from './institution-primary-homework.controller';
import { InstitutionPrimaryController } from './institution-primary.controller';
import { InstitutionSecondaryUniController } from './institution-secondary-uni.controller';

type ControllerClass = { prototype: Record<string, unknown>; name: string };

const PRINCIPAL_PAGE_HANDLERS: Array<[ControllerClass, string]> = [
  [ClassesController, 'findAll'],
  [InstitutionPrePrimaryController, 'createPrePrimaryAssessment'],
  [InstitutionPrePrimaryController, 'getActivePrePrimaryStudents'],
  [InstitutionPrePrimaryController, 'getDevelopmentalMilestones'],
  [InstitutionPrePrimaryController, 'getChildMilestoneProgress'],
  [InstitutionPrePrimaryLogsController, 'getDailyActivityReports'],
  [InstitutionPrePrimaryLogsController, 'recordFeedingLog'],
  [InstitutionPrePrimaryLogsController, 'getFeedingLogs'],
  [InstitutionPrePrimaryLogsController, 'getNapLogs'],
  [InstitutionPrePrimaryLogsController, 'recordNapLog'],
  [InstitutionPrePrimaryToiletLogsController, 'getToiletTrainingLogs'],
  [InstitutionPrePrimaryToiletLogsController, 'recordToiletTrainingLog'],
  [InstitutionPrimaryHomeworkController, 'createHomework'],
  [InstitutionPrimaryController, 'updateKCPEProgress'],
  [InstitutionPrimaryController, 'getReadingLevels'],
  [ExamTimetableSlotsController, 'submitPracticeResult'],
  [TeacherGradesController, 'getCATs'],
  [TeacherAssessmentsController, 'createAssessment'],
  [InstitutionJssClubsController, 'getStudentClubs'],
  [InstitutionJssClubsController, 'createClub'],
  [InstitutionJssController, 'createJSSAssessment'],
  [InstitutionJssCareerController, 'createCareerActivity'],
  [InstitutionSecondaryUniController, 'getUniversityApplications'],
  [InstitutionSecondaryUniController, 'createUniversityApplication'],
  [InstitutionSecondaryUniController, 'listCareerAssessments'],
  [InstitutionSecondaryUniController, 'getCareerStats'],
  [InstitutionSecondaryUniController, 'createCareerAssessment'],
];

describe('institution-management portal route/backend role alignment', () => {
  it.each(PRINCIPAL_PAGE_HANDLERS)(
    'allows school administrators and principals on %s.%s',
    (controller, method) => {
      const handler = controller.prototype[method];
      expect(handler).toBeDefined();
      expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual(
        expect.arrayContaining([UserRole.ADMIN, UserRole.PRINCIPAL]),
      );
    },
  );

  it('keeps shared-resource capability owners aligned with its list endpoint', () => {
    const roles = Reflect.getMetadata(
      ROLES_KEY,
      LibraryResourcesController.prototype.list,
    );
    expect(roles).toEqual(
      expect.arrayContaining([
        UserRole.ADMIN,
        UserRole.SCHOOL_ADMIN,
        UserRole.PRINCIPAL,
        UserRole.OWNER,
        UserRole.HOD,
        UserRole.TEACHER,
      ]),
    );
  });
});
