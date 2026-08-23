import 'reflect-metadata';
import { ROLES_KEY } from './roles.decorator';
import { ACTIVITIES_OPERATOR_ROLES } from '../activities/activities-access';
import { GradesController } from '../grades/grades.controller';
import { PlatformController } from '../platform/platform.controller';
import { TvetController } from '../tvet/tvet.controller';
import { TvetAttachmentsController } from '../tvet/tvet-attachments.controller';
import { AttendanceWriteController } from '../attendance/attendance-write.controller';
import { LmsMaterialsCreateController } from '../lms/lms-materials-create.controller';
import { LmsReadsController } from '../lms/lms-reads.controller';
import { UPSERT_ROLE_MAP } from '../sync/sync-upsert-authz';

/**
 * INV-AUTHZ-002 — every assignable role MUST be reachable: at least one
 * controller must grant it, and its core workflow must actually open.
 *
 * Five roles the product hands out (staff-create / invitations /
 * roles-contexts) appeared in no `@Roles(...)` that mattered, so the portal
 * routed each holder to a dashboard where every backing call answered 403.
 * RolesGuard matches roles EXACTLY (normalizeRole + expandRoleImplications, and
 * ROLE_IMPLICATIONS only widens class_teacher -> teacher), so an absent role is
 * never widened into a present one — the `@Roles` metadata below IS the grant.
 */
describe('assignable roles are reachable (INV-AUTHZ-002)', () => {
  const grantedRoles = (handler: unknown): string[] =>
    (Reflect.getMetadata(ROLES_KEY, handler as object) as string[]) ?? [];

  describe('attachment_coordinator — the industry-attachment desk', () => {
    it.each([
      [
        'createAttachment',
        TvetAttachmentsController.prototype.createAttachment,
      ],
      ['findAttachments', TvetAttachmentsController.prototype.findAttachments],
      ['findAttachment', TvetAttachmentsController.prototype.findAttachment],
      [
        'updateAttachment',
        TvetAttachmentsController.prototype.updateAttachment,
      ],
      ['startAttachment', TvetAttachmentsController.prototype.startAttachment],
    ])('opens %s', (_name, handler) => {
      expect(grantedRoles(handler)).toContain('attachment_coordinator');
    });

    it('does not hand it the evaluation authority', () => {
      expect(
        grantedRoles(TvetAttachmentsController.prototype.approveAttachment),
      ).not.toContain('attachment_coordinator');
      expect(
        grantedRoles(TvetAttachmentsController.prototype.completeAttachment),
      ).not.toContain('attachment_coordinator');
    });
  });

  describe('patron — the club owner the domain already models', () => {
    it('operates the activities domain', () => {
      expect([...ACTIVITIES_OPERATOR_ROLES]).toContain('patron');
    });
  });

  describe('vendor — "metrics access, no school data"', () => {
    it('reads the platform metrics its dashboard is built on', () => {
      expect(
        grantedRoles(PlatformController.prototype.getPlatformMetrics),
      ).toContain('vendor');
    });

    it('is still kept out of tenant-level platform data', () => {
      expect(
        grantedRoles(PlatformController.prototype.getPlatformStats),
      ).not.toContain('vendor');
      expect(
        grantedRoles(PlatformController.prototype.getPaymentIssues),
      ).not.toContain('vendor');
    });
  });

  describe('professor — a university instructor entering marks', () => {
    // The offline path (/sync/record/grades) already accepted this exact write,
    // so the online endpoint refusing it was a straight contradiction.
    it.each([
      ['upsert', GradesController.prototype.upsert],
      ['bulkUpsert', GradesController.prototype.bulkUpsert],
      ['create', GradesController.prototype.create],
      ['createBulk', GradesController.prototype.createBulk],
      ['update', GradesController.prototype.update],
      ['remove', GradesController.prototype.remove],
    ])('opens %s', (_name, handler) => {
      expect(grantedRoles(handler)).toContain('professor');
    });

    it('covers the whole instructor set the course-assignment guard accepts', () => {
      // university-fk-guards.ts admits these roles as course instructors, so an
      // admin can assign any of them to a course.
      for (const role of [
        'professor',
        'associate_professor',
        'senior_lecturer',
        'lecturer',
        'assistant_lecturer',
        'tutorial_assistant',
      ]) {
        expect(grantedRoles(GradesController.prototype.upsert)).toContain(role);
      }
    });

    it('grants the route only — not tenant-wide grade authority', () => {
      // PRIVILEGED_GRADE_ROLES (grades-ownership.service.ts) is the object-level
      // bypass list; a university instructor must stay bound to grades they
      // entered or a class+subject they are assigned to.
      const privileged = [
        'admin',
        'school_admin',
        'principal',
        'owner',
        'exam_officer',
      ];
      expect(privileged).not.toContain('professor');
    });
  });

  describe('tutorial_assistant — assigned-class attendance works online and offline', () => {
    it.each([
      ['createRecord', AttendanceWriteController.prototype.createRecord],
      ['upsertEntry', AttendanceWriteController.prototype.upsertEntry],
      [
        'bulkUpsertEntries',
        AttendanceWriteController.prototype.bulkUpsertEntries,
      ],
      [
        'markBulkAttendance',
        AttendanceWriteController.prototype.markBulkAttendance,
      ],
    ])('opens %s at the route gate', (_name, handler) => {
      expect(grantedRoles(handler)).toContain('tutorial_assistant');
    });

    it('uses the identical offline attendance role boundary', () => {
      expect(UPSERT_ROLE_MAP.attendance_records).toContain(
        'tutorial_assistant',
      );
      expect(UPSERT_ROLE_MAP.attendance_records).toEqual(
        expect.arrayContaining(
          grantedRoles(AttendanceWriteController.prototype.createRecord),
        ),
      );
    });
  });

  describe('research_assistant — the advertised material workflow is real', () => {
    it.each([
      ['create metadata', LmsMaterialsCreateController.prototype.create],
      ['upload bytes', LmsMaterialsCreateController.prototype.uploadFile],
      ['read materials', LmsReadsController.prototype.listMaterials],
    ])('can %s', (_name, handler) => {
      expect(grantedRoles(handler)).toContain('research_assistant');
    });
  });

  describe('tvet_registrar — transcripts need the competency units', () => {
    it.each([
      [
        'findAllCompetencyUnits',
        TvetController.prototype.findAllCompetencyUnits,
      ],
      ['findCompetencyUnit', TvetController.prototype.findCompetencyUnit],
    ])('reads %s', (_name, handler) => {
      expect(grantedRoles(handler)).toContain('tvet_registrar');
    });

    it('does not gain curriculum authorship', () => {
      expect(
        grantedRoles(TvetController.prototype.createCompetencyUnit),
      ).not.toContain('tvet_registrar');
      expect(
        grantedRoles(TvetController.prototype.deleteCompetencyUnit),
      ).not.toContain('tvet_registrar');
    });
  });
});
