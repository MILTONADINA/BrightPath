import { ForbiddenException, Injectable } from '@nestjs/common';
import {
  grantSchools,
  grantsAt,
  type SchoolCapabilityGrant,
} from '../auth/role-grants/school-capability-grants.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ATTENDANCE_CAPTURE_NOT_GRANTED } from './attendance-capture-grant.helper';
import {
  DAY_MS,
  correctionNeedsSecondPerson,
  correctionWindowDays,
} from './attendance-correction.helper';
import {
  CORRECTION_REQUESTS_FEATURE,
  CORRECTION_REQUESTS_MIGRATION,
  toRequestView,
} from './attendance-correction-request.helper';
import { SHOWN_REGISTER_STATUSES } from './attendance-correction-picker.service';
import { pageOf } from './attendance-page.helper';
import { resolveMutableAttendanceRecordLeaf } from './attendance-record-authz.helper';
import {
  learnerNames,
  markHistories,
  entryPage,
  windowState,
} from './attendance-correction-sheet.helper';

/** Rule 20: the product reads that fill the correction and approval screens. */
@Injectable()
export class AttendanceCorrectionReadService {
  constructor(private readonly prisma: PrismaService) {}

  sheet(
    actorId: string,
    tenantId: string,
    grants: readonly SchoolCapabilityGrant[],
    recordId: string,
    limit = 50,
    cursor?: string,
  ) {
    return requireAppliedSchema(
      CORRECTION_REQUESTS_FEATURE,
      CORRECTION_REQUESTS_MIGRATION,
      async () => {
        const organizationId = await resolveMutableAttendanceRecordLeaf(
          this.prisma,
          recordId,
          tenantId,
          actorId,
        );
        if (grantsAt(grants, organizationId).length === 0) {
          throw new ForbiddenException(ATTENDANCE_CAPTURE_NOT_GRANTED);
        }
        const register = await this.prisma.attendance_records.findFirst({
          where: {
            id: recordId,
            tenant_id: tenantId,
            organization_id: organizationId,
            status: { in: SHOWN_REGISTER_STATUSES },
          },
          select: { date: true, status: true, marked_at: true },
        });
        if (!register) {
          throw new DomainException(
            ErrorCode.RESOURCE_NOT_FOUND,
            'No submitted register is open here',
          );
        }
        const entries = await entryPage(
          this.prisma,
          { tenantId, organizationId, recordId },
          limit,
          cursor,
        );
        const page = pageOf(entries, limit, (row) => row.id);
        const names = await learnerNames(this.prisma, tenantId, page.data);
        const marks = await markHistories(
          this.prisma,
          { tenantId, organizationId, recordId },
          page.data,
        );
        const window = await windowState(
          () => correctionWindowDays(this.prisma, tenantId, organizationId),
          register.marked_at,
          DAY_MS,
        );
        return {
          record_id: recordId,
          date: register.date.toISOString().slice(0, 10),
          register_status: register.status,
          ...window,
          second_person_required: await correctionNeedsSecondPerson(
            this.prisma,
            tenantId,
            organizationId,
          ),
          marks: {
            ...page,
            data: marks.map((mark) => ({
              ...mark,
              learner_name: names.get(mark.student_id) ?? null,
            })),
          },
        };
      },
    );
  }

  /** Waiting requests of the approver's schools, oldest first. */
  pending(
    actorId: string,
    tenantId: string,
    grants: readonly SchoolCapabilityGrant[],
    limit = 25,
    cursor?: string,
  ) {
    return requireAppliedSchema(
      CORRECTION_REQUESTS_FEATURE,
      CORRECTION_REQUESTS_MIGRATION,
      async () => {
        const where = {
          tenant_id: tenantId,
          organization_id: { in: grantSchools(grants) },
          state: 'pending',
        };
        const rows = await this.prisma.attendance_correction_requests.findMany({
          where: cursor ? { ...where, id: { gt: cursor } } : where,
          orderBy: { id: 'asc' },
          take: limit + 1,
        });
        const page = pageOf(rows, limit, (row) => row.id);
        const names = await learnerNames(this.prisma, tenantId, page.data);
        const registers = await this.prisma.attendance_records.findMany({
          where: {
            tenant_id: tenantId,
            id: { in: page.data.map((row) => row.attendance_record_id) },
          },
          select: { id: true, date: true },
          take: limit,
        });
        const days = new Map(
          registers.map((r) => [r.id, r.date.toISOString().slice(0, 10)]),
        );
        return {
          ...page,
          data: page.data.map((row) => ({
            ...toRequestView(row),
            learner_name: names.get(row.student_id) ?? null,
            date: days.get(row.attendance_record_id) ?? null,
            own_request: row.requested_by === actorId,
          })),
        };
      },
    );
  }
}
