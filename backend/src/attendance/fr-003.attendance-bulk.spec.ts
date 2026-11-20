// Row FR-003 (BP-ATTENDANCE-BULK-001): bulk marking only if separately approved.
// No approved school-policy source exists (LB-07), so both server paths refuse
// before any read or write: POST /attendance/records/bulk answers
// ATTENDANCE.BULK.NOT_APPROVED and POST academic-publication/attendance/
// sessions/:id/bulk-mark answers RELEASE.OPERATION.DISABLED.
import { AcademicPublicationBulkController } from '../academic-publication/academic-publication-bulk.controller';
import type { AcademicPublicationRequest } from '../academic-publication/academic-publication-actor.helper';
import { AcademicPublicationAttendanceBulkMarkDto } from '../academic-publication/dto/academic-publication-bulk.dto';
import type { GradeBulkDraftService } from '../academic-publication/grade-bulk-draft.service';
import type { AuditService } from '../audit/audit.service';
import {
  ACADEMIC_PUBLICATION_OPERATIONS as OPS,
  ACADEMIC_PUBLICATION_PROFILE_DENIED,
  isAcademicPublicationGranted,
} from '../common/capabilities/academic-publication.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import type { NotificationService } from '../notifications/notification.service';
import type { PrismaService } from '../prisma/prisma.service';
import { isAttendanceBulkMarkingApproved } from './attendance-bulk-policy.helper';
import { createAttendanceMarkAuthorization } from './attendance-mark-authorization.helper';
import { AttendanceMarkService } from './attendance-mark.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const SESSION = '77777777-7777-4777-8777-777777777777';

/** A Prisma double whose every model method throws if touched. */
function untouchablePrisma(): { touched: string[]; client: PrismaService } {
  const touched: string[] = [];
  const client = new Proxy(
    {},
    {
      get: (_t, model: string) =>
        new Proxy(
          {},
          {
            get: (_m, method: string) => () => {
              touched.push(`${model}.${method}`);
              throw new Error(`unexpected ${model}.${method}`);
            },
          },
        ),
    },
  ) as unknown as PrismaService;
  return { touched, client };
}

describe('FR-003 attendance bulk marking', () => {
  it('has no approved source: bulk marking is disabled for every school', () => {
    expect(isAttendanceBulkMarkingApproved()).toBe(false);
  });

  it('refuses POST /attendance/records/bulk before any read or write', async () => {
    const { touched, client } = untouchablePrisma();
    const notify = { notifyAbsence: jest.fn() };
    const service = new AttendanceMarkService(
      client,
      notify as unknown as NotificationService,
      { log: jest.fn() } as unknown as AuditService,
    );
    await expect(
      service.markBulkAttendance(
        createAttendanceMarkAuthorization({
          userId: ACTOR,
          tenantId: TENANT,
          authorizedRoleRows: [{ role: 'teacher', organization_id: null }],
          organizationScope: { tenantWide: true, organizationIds: [] },
        }),
        'class-1',
        new Date('2026-11-10'),
        ['s1', 's2'],
        'present',
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_BULK_MARKING_NOT_APPROVED,
    });
    expect(touched).toEqual([]);
    expect(notify.notifyAbsence).not.toHaveBeenCalled();
  });

  it('refuses the academic-publication bulk-mark before any read or write', async () => {
    const { touched, client } = untouchablePrisma();
    const controller = new AcademicPublicationBulkController(
      client,
      {} as GradeBulkDraftService,
    );
    const req = {
      user: { sub: ACTOR },
      tenantId: TENANT,
      authorizedRoles: ['teacher'],
    } as unknown as AcademicPublicationRequest;
    await expect(
      controller.bulkMark(
        req,
        SESSION,
        new AcademicPublicationAttendanceBulkMarkDto(),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
    expect(touched).toEqual([]);
  });

  it('is profile-denied and granted to no role (deny by default)', () => {
    expect(
      ACADEMIC_PUBLICATION_PROFILE_DENIED.has(OPS.ATTENDANCE_BULK_MARK),
    ).toBe(true);
    for (const role of ['teacher', 'school_admin', 'principal', 'owner']) {
      expect(
        isAcademicPublicationGranted(OPS.ATTENDANCE_BULK_MARK, [role]),
      ).toBe(false);
    }
  });

  it.each(['present', 'absent', 'late', 'excused'])(
    'BP-ATTENDANCE-BULK-001 FR-003: bulk-applying the status %s is refused 403 with a typed reason and nothing is read, written or notified',
    async (status) => {
      const { touched, client } = untouchablePrisma();
      const notify = { notifyAbsence: jest.fn() };
      const audit = { log: jest.fn() };
      const service = new AttendanceMarkService(
        client,
        notify as unknown as NotificationService,
        audit as unknown as AuditService,
      );
      const thrown = await service
        .markBulkAttendance(
          createAttendanceMarkAuthorization({
            userId: ACTOR,
            tenantId: TENANT,
            authorizedRoleRows: [{ role: 'teacher', organization_id: null }],
            organizationScope: { tenantWide: true, organizationIds: [] },
          }),
          'class-1',
          new Date('2026-11-10'),
          ['s1', 's2'],
          status,
        )
        .catch((e: unknown) => e);
      expect(thrown).toMatchObject({
        code: ErrorCode.ATTENDANCE_BULK_MARKING_NOT_APPROVED,
      });
      expect((thrown as { getStatus(): number }).getStatus()).toBe(403);
      expect(touched).toEqual([]);
      expect(notify.notifyAbsence).not.toHaveBeenCalled();
      expect(audit.log).not.toHaveBeenCalled();
    },
  );

  it('BP-ATTENDANCE-BULK-001 FR-003: the academic-publication bulk-mark control is denied to every role and is not reachable by an administrator title', () => {
    for (const role of [
      'teacher',
      'school_admin',
      'admin',
      'principal',
      'owner',
    ]) {
      expect(
        isAcademicPublicationGranted(OPS.ATTENDANCE_BULK_MARK, [role]),
      ).toBe(false);
    }
    expect(isAcademicPublicationGranted(OPS.ATTENDANCE_BULK_MARK, [])).toBe(
      false,
    );
  });
});
