import { ForbiddenException, Injectable } from '@nestjs/common';
import type { SchoolCapabilityGrant } from '../auth/role-grants/school-capability-grants.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { ATTENDANCE_CAPTURE_NOT_GRANTED } from './attendance-capture-grant.helper';
import { grantedCohortWhere } from './attendance-grant-cohort.helper';
import { pageOf } from './attendance-page.helper';
import { CORRECTABLE_REGISTER_STATUSES } from './attendance-register-correction.helper';

/** Registers a correction screen shows: a draft is still edited as before. */
export const SHOWN_REGISTER_STATUSES = [
  ...CORRECTABLE_REGISTER_STATUSES,
  'approved',
];

/** Rule 20: the class and day lists of the correction screen. */
@Injectable()
export class AttendanceCorrectionPickerService {
  constructor(private readonly prisma: PrismaService) {}

  async classes(
    actorId: string,
    tenantId: string,
    grants: readonly SchoolCapabilityGrant[],
    limit = 25,
    cursor?: string,
  ) {
    const where = await grantedCohortWhere(
      this.prisma,
      actorId,
      tenantId,
      grants,
    );
    const rows = await this.prisma.classes.findMany({
      where: cursor ? { AND: [where, { id: { gt: cursor } }] } : where,
      select: { id: true, name: true, organization_id: true },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    return pageOf(rows, limit, (row) => row.id);
  }

  async registers(
    actorId: string,
    tenantId: string,
    grants: readonly SchoolCapabilityGrant[],
    classId: string,
    limit = 25,
    cursor?: string,
  ) {
    const own = await this.prisma.classes.findFirst({
      where: {
        AND: [
          await grantedCohortWhere(this.prisma, actorId, tenantId, grants),
          { id: classId },
        ],
      },
      select: { organization_id: true },
    });
    if (!own) throw new ForbiddenException(ATTENDANCE_CAPTURE_NOT_GRANTED);
    const where = {
      tenant_id: tenantId,
      organization_id: own.organization_id,
      class_id: classId,
      status: { in: SHOWN_REGISTER_STATUSES },
    };
    const after = cursor
      ? await this.prisma.attendance_records.findFirst({
          where: { ...where, id: cursor },
          select: { id: true, date: true },
        })
      : null;
    if (cursor && !after) throw invalidCursor();
    const rows = await this.prisma.attendance_records.findMany({
      where: after
        ? {
            ...where,
            OR: [
              { date: { lt: after.date } },
              { date: after.date, id: { lt: after.id } },
            ],
          }
        : where,
      select: { id: true, date: true, status: true },
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const page = pageOf(rows, limit, (row) => row.id);
    return {
      ...page,
      data: page.data.map((row) => ({
        id: row.id,
        date: row.date.toISOString().slice(0, 10),
        status: row.status,
      })),
    };
  }
}

function invalidCursor(): DomainException {
  return new DomainException(
    ErrorCode.PAGE_CURSOR_INVALID,
    'This page cursor is not valid for this query. Run the query again.',
  );
}
