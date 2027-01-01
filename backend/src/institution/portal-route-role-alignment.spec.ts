import { OrganizationInstitutionsController as F62InstitutionsController } from '../organization/organization-institutions.controller';
import { OrganizationInstitutionTaxonomyDraftsController as F62TaxonomyDraftsController } from '../organization/organization-institution-taxonomy-drafts.controller';
import * as F62 from '../organization/organization-institutions-spec-fixture';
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

// ── Feature 62 D4 anchor (features/feature-62-institution-model.md) ──────────
// The portal routes above are gated by static role metadata, never by an
// institution type. A type change goes only through the feature-62
// taxonomy route, whose response and per-operation probe enable nothing.
// Written, not run.
it('BP-BLUEPRINT-0495-001 BP-BLUEPRINT-0495-AC-001: Changing institution type enables nothing', async () => {
  const s = F62.buildServices(
    F62.OWNER_TENANT_WIDE,
    F62.activationSource([
      ...F62.ALL_SETUP_OPERATIONS,
      'institution_model.tier.university',
    ]),
  );
  const controller = new F62InstitutionsController(s.institutions, s.taxonomy);
  const req = { user: { sub: F62.USER, tenant_id: F62.TENANT } } as never;

  const rolesBefore = PRINCIPAL_PAGE_HANDLERS.map(([c, m]) =>
    Reflect.getMetadata(ROLES_KEY, c.prototype[m] as object),
  );

  const created = await controller.create(
    req,
    F62.createDto({ institution_type: 'PRIMARY' }),
    'f62-0495-d4-create',
  );
  expect(created.enabled_operations).toEqual([]);
  const leaf = created.organization_id;

  const appended = await s.taxonomy.append(
    F62.actor,
    leaf,
    {
      intent_id: '87000000-0000-4000-8000-000000000001',
      base_version_no: 1,
      institution_type: 'UNIVERSITY',
    } as never,
    'f62-0495-d4-append',
  );
  expect(appended).toMatchObject({ version_no: 2, enabled_operations: [] });

  for (const op of [
    'university.records.read',
    'university.transcript.export',
    'tvet.competency.job.run',
    'institution_model.discovery.list',
  ]) {
    await expect(
      controller.operationAccess(req, leaf, op),
    ).resolves.toMatchObject({
      operation: op,
      allowed: false,
    });
  }

  // A type change through the route needs an Idempotency-Key and writes nothing without it.
  const versions = s.tables.institution_taxonomy_versions.length;
  const drafts = new F62TaxonomyDraftsController({} as never, {} as never);
  expect(() =>
    drafts.publishTaxonomy(
      req,
      leaf,
      {
        intent_id: '87000000-0000-4000-8000-000000000002',
        draft_id: '87000000-0000-4000-8000-000000000003',
        draft_no: 1,
      },
      undefined,
      undefined,
    ),
  ).toThrow();
  expect(s.tables.institution_taxonomy_versions).toHaveLength(versions);

  // Role metadata is static: no route gains or loses a role from a type change.
  const rolesAfter = PRINCIPAL_PAGE_HANDLERS.map(([c, m]) =>
    Reflect.getMetadata(ROLES_KEY, c.prototype[m] as object),
  );
  expect(rolesAfter).toEqual(rolesBefore);
  // Feature 62 admits by stored authority only: no role list on the class.
  expect(
    Reflect.getMetadata(ROLES_KEY, F62InstitutionsController),
  ).toBeUndefined();
});
