import {
  Injectable,
  Inject,
  forwardRef,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationService } from '../notifications/notification.service';
import {
  ATTENDANCE_CLASS_SCOPE_UNRESOLVED,
  ATTENDANCE_SCHOOL_SCOPE_DENIED,
  resolveAttendanceClassOrganizationFromSnapshot,
} from './attendance-class-ownership.helper';
import {
  consumeAttendanceMarkAuthorization,
  type AttendanceMarkAuthorization,
} from './attendance-mark-authorization.helper';
import { assertNotFutureTenantDay } from './attendance-tenant-day.helper';
import { commitBulkAttendance } from './attendance-mark-transaction.helper';
import {
  assertAttendanceBulkMarkingApproved,
  isAttendanceBulkMarkingApproved,
} from './attendance-bulk-policy.helper';

@Injectable()
export class AttendanceMarkService {
  constructor(
    private prisma: PrismaService,
    private notificationService: NotificationService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
  ) {}

  async markBulkAttendance(
    authorization: AttendanceMarkAuthorization,
    classId: string,
    date: Date,
    studentIds: string[],
    status: string,
  ) {
    const snapshot = consumeAttendanceMarkAuthorization(authorization);
    const { userId, tenantId, authorizedRoleRows } = snapshot;

    // BP-ATTENDANCE-BULK-001: refused before any read or write unless the school
    // approved bulk marking (403 with a typed reason).
    assertAttendanceBulkMarkingApproved(isAttendanceBulkMarkingApproved());

    // R113-37: the real "no future day" bound. The DTO validator can only
    // sanity-check the shape against UTC (it has no tenant, so no timezone);
    // this rejects anything past the TENANT's own calendar day before a single
    // row is written or a single guardian absence alert fans out.
    await assertNotFutureTenantDay(this.prisma, tenantId, date);

    // Object-level authz: a plain teacher may only mark a class assigned to them.
    // A class outside the caller's school scope (or outside the tenant) answers
    // 404, not 403, so another school's class identifiers are not confirmed.
    const organizationId = await resolveAttendanceClassOrganizationFromSnapshot(
      this.prisma,
      userId,
      classId,
      tenantId,
      authorizedRoleRows,
    ).catch((error: unknown) => {
      if (
        error instanceof ForbiddenException &&
        (error.message === ATTENDANCE_CLASS_SCOPE_UNRESOLVED ||
          error.message === ATTENDANCE_SCHOOL_SCOPE_DENIED)
      ) {
        throw new NotFoundException('Class not found');
      }
      throw error;
    });

    const { record, results } = await commitBulkAttendance(this.prisma, {
      authorization: snapshot,
      classId,
      organizationId,
      date,
      studentIds,
      status,
    });

    this.auditService.log({
      tenantId,
      userId,
      action: 'CREATE',
      resourceType: 'BulkAttendance',
      resourceId: record.id,
      changes: {
        classId,
        date: date.toISOString(),
        studentCount: studentIds.length,
        status,
      },
    });
    return results;
  }
}
