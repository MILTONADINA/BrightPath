/**
 * INV-CONTRACT-008 conformance — shipped code may depend only on the APPLIED
 * database schema.
 *
 * PENDING-MIGRATION-COVERAGE: file_upload_intents @ 20260817011000_file_upload_path_claims.sql
 * PENDING-MIGRATION-COVERAGE: dunning_dispatches @ 20260817014000_durable_dunning_dispatches.sql
 *
 * Two shapes of the same defect are proved here:
 *
 *  1. PROJECTION — an unprojected Prisma read/write SELECTs (or RETURNINGs)
 *     every scalar the DESIRED model declares, including columns the live
 *     database does not have. Postgres answers 42703 and the endpoint 500s for
 *     every caller. These tests assert the emitted query names only applied
 *     columns.
 *
 *  2. FAIL CLOSED — the feature genuinely needs the pending object. There is
 *     nothing honest to substitute, so the call site must refuse with an
 *     explicit 503 naming the migration rather than an opaque 500, and must not
 *     leave a half-finished side effect behind.
 */
import { ServiceUnavailableException } from '@nestjs/common';
import { SubjectsController } from '../academic/subjects.controller';
import { DepartmentsService } from '../departments/departments.service';
import { AnnouncementsService } from '../communication/announcements.service';
import { FinancePdfService } from '../finance/finance-pdf.service';
import { ActivitiesSessionsService } from '../activities/activities-sessions.service';
import { persistSessionAttendance } from '../activities/activities-session-write.helper';
import {
  createDelegationIdempotent,
  findAuthorizedDepartmentIds,
  findHeadedDepartment,
} from '../hod/hod-headship';
import { createDepartmentAnnouncement } from '../hod/hod-announcement-write.helper';
import { FilesUploadService } from '../files/files-upload.service';
import { dispatchDunningNotifications } from '../subscriptions/dunning-dispatch.helper';
import { PendingMigrationException } from './pending-schema.helper';

type Any = any;

/**
 * Department writes now commit with their audit fact in one transaction
 * (department-audit.helper): the double runs the callback on itself and
 * accepts the audit write.
 */
const auditedDb = (models: Record<string, unknown>): Any => {
  const db: Any = {
    schools: { findMany: jest.fn().mockResolvedValue([]) },
    audit_logs: { createMany: jest.fn().mockResolvedValue({ count: 1 }) },
    ...models,
  };
  db.$transaction = (fn: (tx: Any) => unknown) => fn(db);
  return db;
};

/** The error Postgres/Prisma raise for a column the database does not have. */
const missingColumn = (column: string) =>
  Object.assign(
    new Error(
      `The column \`${column}\` does not exist in the current database.`,
    ),
    { code: 'P2022' },
  );

/** The error Prisma raises for a relation the database does not have. */
const missingTable = (table: string) =>
  Object.assign(
    new Error(
      `The table \`public.${table}\` does not exist in the current database.`,
    ),
    { code: 'P2021' },
  );

const req = (tenantId?: string) =>
  ({ user: { sub: 'user-1', tenant_id: tenantId } }) as Any;

describe('INV-CONTRACT-008 — shipped code depends only on the applied schema', () => {
  describe('projection: no query names a desired-only column', () => {
    it('SubjectsController.findAll omits subjects.department_id', async () => {
      const findMany = jest.fn().mockResolvedValue([]);
      const controller = new SubjectsController(
        {
          subjects: {
            findMany,
            count: jest.fn().mockResolvedValue(0),
            groupBy: jest.fn().mockResolvedValue([]),
          },
        } as Any,
        {} as Any,
      );

      await controller.findAll(req('tenant-1'));

      expect(findMany).toHaveBeenCalledTimes(1);
      expect(findMany.mock.calls[0][0].omit).toEqual({ department_id: true });
    });

    it('SubjectsController.findOne omits subjects.department_id', async () => {
      const findFirst = jest.fn().mockResolvedValue({ id: 'subject-1' });
      const controller = new SubjectsController(
        { subjects: { findFirst } } as Any,
        {} as Any,
      );

      await controller.findOne('subject-1', req('tenant-1'));

      expect(findFirst.mock.calls[0][0].omit).toEqual({ department_id: true });
    });

    it('DepartmentsService.create never names departments.school_id', async () => {
      const create = jest
        .fn()
        .mockResolvedValue({ id: 'dept-1', organization_id: 'o1' });
      const service = new DepartmentsService(
        auditedDb({
          organizations: {
            findFirst: jest.fn().mockResolvedValue({ id: 'o1' }),
          },
          staff: { findFirst: jest.fn().mockResolvedValue({ id: 's1' }) },
          departments: { create },
        }),
      );

      await service.create({ name: 'Maths', school_id: 'o1' } as Any, {
        tenantId: 't1',
        organizationIds: ['o1'],
      });

      const args = create.mock.calls[0][0];
      expect(args.data).not.toHaveProperty('school_id');
      expect(args.data.organization_id).toBe('o1');
      expect(args.omit).toEqual({ school_id: true });
    });

    it('DepartmentsService.createBulk never names departments.school_id', async () => {
      // Bulk create returns the inserted rows so each gets its audit fact.
      const createMany = jest
        .fn()
        .mockResolvedValue([{ id: 'dept-1', organization_id: 'o1' }]);
      const service = new DepartmentsService(
        auditedDb({
          organizations: {
            findFirst: jest.fn().mockResolvedValue({ id: 'o1' }),
          },
          staff: { findFirst: jest.fn() },
          departments: { createManyAndReturn: createMany },
        }),
      );

      await service.createBulk([{ name: 'Maths', school_id: 'o1' }] as Any, {
        tenantId: 't1',
        organizationIds: ['o1'],
      });

      expect(createMany.mock.calls[0][0].data[0]).not.toHaveProperty(
        'school_id',
      );
      expect(createMany.mock.calls[0][0].data[0].organization_id).toBe('o1');
    });

    it('DepartmentsService.findAll filters and projects applied columns only', async () => {
      const findMany = jest.fn().mockResolvedValue([]);
      const service = new DepartmentsService({
        departments: {
          findMany,
          count: jest.fn().mockResolvedValue(0),
        },
        $transaction: jest.fn((operations: Promise<unknown>[]) =>
          Promise.all(operations),
        ),
      } as Any);

      await service.findAll(
        { tenantId: 't1', organizationIds: ['o1'] },
        { schoolId: 'o1' },
      );

      const args = findMany.mock.calls[0][0];
      expect(args.where).not.toHaveProperty('school_id');
      expect(args.where.organization_id).toEqual({ in: ['o1'] });
      expect(args.omit).toEqual({ school_id: true });
    });

    it('DepartmentsService.findOne and update omit departments.school_id', async () => {
      const findFirst = jest
        .fn()
        .mockResolvedValue({ id: 'dept-1', organization_id: 'o1' });
      const update = jest
        .fn()
        .mockResolvedValue({ id: 'dept-1', organization_id: 'o1' });
      const service = new DepartmentsService(
        auditedDb({
          organizations: {
            findFirst: jest.fn().mockResolvedValue({ id: 'o1' }),
          },
          staff: { findFirst: jest.fn() },
          departments: { findFirst, update },
          // A PATCH naming the school locks the department row.
          $queryRaw: jest.fn().mockResolvedValue([]),
        }),
      );

      await service.findOne('dept-1', {
        tenantId: 't1',
        organizationIds: ['o1'],
      });
      await service.update('dept-1', { school_id: 'o1' } as Any, {
        tenantId: 't1',
        organizationIds: ['o1'],
      });

      expect(findFirst.mock.calls[0][0].omit).toEqual({ school_id: true });
      const args = update.mock.calls[0][0];
      expect(args.data).not.toHaveProperty('school_id');
      expect(args.data.organization_id).toBe('o1');
      expect(args.omit).toEqual({ school_id: true });
    });

    it('findHeadedDepartment omits departments.school_id', async () => {
      const findFirst = jest.fn().mockResolvedValue({ id: 'dept-1' });

      await findHeadedDepartment(
        { departments: { findFirst } } as Any,
        'dept-1',
        't1',
      );

      expect(findFirst.mock.calls[0][0].omit).toEqual({ school_id: true });
    });

    it('AnnouncementsService projects profiles and omits announcements.department_id', async () => {
      const findUnique = jest.fn().mockResolvedValue({ tenant_id: 't1' });
      const create = jest.fn().mockResolvedValue({ id: 'ann-1' });
      const service = new AnnouncementsService({
        profiles: {
          findUnique,
          findFirst: jest.fn().mockResolvedValue({ organization_id: 'org-1' }),
        },
        announcements: { create },
      } as Any);

      await service.create({ title: 'Hi', content: 'There' } as Any, 'user-1', [
        { role: 'admin', organization_id: 'org-1' },
      ]);

      // profiles.school_id was DROPPED by an APPLIED migration: an unprojected
      // read of the author's profile 42703s before any announcement work runs.
      expect(findUnique.mock.calls[0][0].select).toEqual({ tenant_id: true });
      expect(create.mock.calls[0][0].omit).toEqual({
        department_id: true,
        organization_id: true,
      });
    });

    it('FinancePdfService.subscriptionInvoicePdf omits plan_instance_id', async () => {
      const findFirst = jest.fn().mockResolvedValue(null);
      const service = new FinancePdfService({
        profiles: {
          findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
        },
        subscription_invoices: { findFirst },
      } as Any);

      await service.subscriptionInvoicePdf('user-1', 'inv-1');

      expect(findFirst.mock.calls[0][0].omit).toEqual({
        plan_instance_id: true,
      });
    });
  });

  describe('fail closed: a feature that needs a pending migration refuses', () => {
    it('activity-session reads refuse with a 503 that names the migration', async () => {
      const service = new ActivitiesSessionsService({
        activity_sessions: {
          findMany: jest
            .fn()
            .mockRejectedValue(missingColumn('activity_sessions.status')),
          count: jest.fn().mockResolvedValue(0),
        },
        // A tenant-wide operator, so the school-scope lookup admits the read
        // and the pending-migration failure is what the caller sees.
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ role: 'admin', organization_id: null }]),
        },
      } as Any);

      const failure = await service
        .findSessions('t1', 'operator-1')
        .catch((e) => e);

      expect(failure).toBeInstanceOf(PendingMigrationException);
      expect(failure).toBeInstanceOf(ServiceUnavailableException);
      expect(failure.message).toContain(
        '20260817020000_w008_activity_session_attendance.sql',
      );
    });

    it('recording activity attendance refuses instead of 500-ing [PENDING MIGRATION — NOT DEPLOYED: activity_session_attendance]', async () => {
      const prisma = {
        $transaction: jest
          .fn()
          .mockRejectedValue(missingTable('activity_session_attendance')),
      } as Any;

      const failure = await persistSessionAttendance(prisma, 's1', 't1', [
        { studentId: 'stu-1', present: true },
      ]).catch((e) => e);

      expect(failure).toBeInstanceOf(PendingMigrationException);
      expect(failure.message).toContain(
        '20260817020000_w008_activity_session_attendance.sql',
      );
    });

    it('HOD department announcements refuse instead of 500-ing [PENDING MIGRATION — NOT DEPLOYED: announcement_department_recipients]', async () => {
      const prisma = {
        staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
        departments: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'dept-1',
            name: 'Maths',
            organization_id: 'org-1',
            head_of_department_id: null,
          }),
        },
        $transaction: jest
          .fn()
          .mockRejectedValue(
            missingTable('announcement_department_recipients'),
          ),
      } as Any;

      const failure = await createDepartmentAnnouncement(
        prisma,
        {
          tenantId: 't1',
          departmentId: 'dept-1',
          authorId: 'user-1',
          title: 'Staff meeting',
          content: 'Body',
          targetAudience: 'staff',
        },
        {
          userId: 'user-1',
          roles: ['admin'],
          roleRows: [{ role: 'admin', organization_id: 'org-1' }],
        },
      ).catch((e) => e);

      expect(failure).toBeInstanceOf(PendingMigrationException);
      expect(failure.message).toContain(
        '20260817021000_w008_hod_authority_and_scoping.sql',
      );
    });

    it('an unreadable delegation table is distinct from a real empty grant set', async () => {
      const prisma = {
        staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
        departments: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ id: 'dept-headed', created_at: new Date() }]),
        },
        department_delegations: {
          findMany: jest
            .fn()
            .mockRejectedValue(
              missingColumn('department_delegations.permission_key'),
            ),
        },
      } as Any;

      const failure = await findAuthorizedDepartmentIds(
        prisma,
        't1',
        'user-1',
        'announce',
      ).catch((error: unknown) => error);

      // Fail CLOSED and truthfully: dropping permission_key would grant every
      // delegation, while returning only direct headship would disguise a
      // deployment failure as a genuine empty delegated-authority result.
      expect(failure).toBeInstanceOf(PendingMigrationException);
      expect((failure as Error).message).toContain(
        '20260817021000_w008_hod_authority_and_scoping.sql',
      );
    });

    it('creating a delegation refuses instead of writing an unscoped grant', async () => {
      const prisma = {
        department_delegations: {
          findFirst: jest.fn().mockResolvedValue(null),
          create: jest
            .fn()
            .mockRejectedValue(
              missingColumn('department_delegations.permission_key'),
            ),
        },
      } as Any;

      const failure = await createDelegationIdempotent(prisma, {
        tenant_id: 't1',
        department_id: 'dept-1',
        delegate_id: 'user-2',
        permission_key: 'announce',
      } as Any).catch((e) => e);

      expect(failure).toBeInstanceOf(PendingMigrationException);
      expect(failure.message).toContain(
        '20260817021000_w008_hod_authority_and_scoping.sql',
      );
    });

    it('an upload URL is never issued before its intent is recorded [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      const createSignedUploadUrl = jest.fn().mockResolvedValue({
        data: { signedUrl: 'https://example.com/upload' },
        error: null,
      });
      const service = new FilesUploadService(
        {
          getClient: () => ({
            storage: { from: () => ({ createSignedUploadUrl }) },
          }),
        } as Any,
        {
          file_upload_intents: {
            create: jest
              .fn()
              .mockRejectedValue(missingTable('file_upload_intents')),
          },
        } as Any,
      );

      const failure = await service
        .requestUploadUrl(
          {
            filename: 'photo.jpg',
            mimeType: 'image/jpeg',
            fileSize: 1024,
            category: 'avatar' as Any,
          },
          't1',
          'user-1',
        )
        .catch((e) => e);

      expect(failure).toBeInstanceOf(PendingMigrationException);
      // The decisive assertion: no live, writable storage URL was minted for a
      // path the confirm side can never accept.
      expect(createSignedUploadUrl).not.toHaveBeenCalled();
    });

    it('dunning stops the episode instead of retrying every recipient [PENDING MIGRATION — NOT DEPLOYED: dunning_dispatches]', async () => {
      const sendNotification = jest.fn();
      const logger = { error: jest.fn(), warn: jest.fn(), log: jest.fn() };
      const create = jest
        .fn()
        .mockRejectedValue(missingTable('dunning_dispatches'));
      const deps = {
        prisma: {
          user_roles: {
            findMany: jest.fn().mockResolvedValue([
              { id: 'r1', user_id: 'admin-1' },
              { id: 'r2', user_id: 'admin-2' },
            ]),
          },
          dunning_dispatches: { create, updateMany: jest.fn() },
        },
        notifications: { sendNotification },
        logger,
      } as Any;

      const failure = await dispatchDunningNotifications(deps, {
        tenantId: 't1',
        episodeAt: new Date('2026-08-01T00:00:00Z'),
        daysPastDue: 10,
        level: 'warning',
        channels: ['email'],
        title: 'Overdue',
        message: 'Please pay',
      } as Any).catch((e) => e);

      expect(failure).toBeInstanceOf(PendingMigrationException);
      expect(failure.message).toContain(
        '20260817014000_durable_dunning_dispatches.sql',
      );
      // Nothing was sent (a notice with no durable record is not idempotent),
      // and the second recipient was never attempted against the same gap.
      expect(sendNotification).not.toHaveBeenCalled();
      expect(create).toHaveBeenCalledTimes(1);
    });
  });
});
