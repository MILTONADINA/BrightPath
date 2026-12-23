import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { canonicalPersonId } from '../../auth/canonical-ids.helper';
import { lockSchoolGrants } from '../../auth/role-grants/role-grant-rules.helper';
import { isStaffMemberOfSchool } from '../../auth/role-grants/school-capability-holding.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { QuotaCounterKey } from '../../entitlements/quota-counter-key';
import { seatLimitDenial } from '../../entitlements/tenant-seat-quota.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  commitHeldSeatsInTransaction,
  holdSeatsInTransaction,
} from '../../tenancy-lifecycle/quota-reservation.helper';
import { writeEmploymentAudit } from '../employment-relationships.helper';
import { generateStaffNumber } from '../staff-number.util';
import {
  requireHiringAdministrator,
  type HiringScope,
} from './hire-existing-member.authority';
import { unrecordedMemberIds } from './hire-existing-member.candidates.helper';

const alreadyRecorded = () =>
  new DomainException(
    ErrorCode.STAFF_RECORD_ALREADY_EXISTS,
    'This person already has a staff record',
  );

/** D17-HIRE-006: names no school and returns no id. */
const atAnotherSchool = () =>
  new DomainException(
    ErrorCode.STAFF_RECORD_OTHER_SCHOOL,
    'This person is already a staff member of this institution and is moved by a transfer',
  );

/** D17-HIRE-007: one answer, whatever exists outside this institution. */
function notAvailable(): DomainException {
  // Closed words only: no person, tenant or school.
  new Logger('StaffHire').warn('staff_hire_not_available_total');
  return new DomainException(
    ErrorCode.STAFF_HIRE_NOT_AVAILABLE,
    'This account cannot be hired here; contact support',
  );
}

/** The one-row-per-person index, as PostgreSQL names it. */
const PERSON_KEY = 'staff_user_id_key';

/**
 * Only the one-row-per-person key; another unique collision is not this. The
 * driver adapter reports the index under driverAdapterError, not meta.target.
 */
function isPersonCollision(error: unknown): boolean {
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) ||
    error.code !== 'P2002'
  )
    return false;
  const meta = error.meta as
    | {
        target?: unknown;
        driverAdapterError?: {
          cause?: { constraint?: { index?: string; fields?: string[] } };
        };
      }
    | undefined;
  const constraint = meta?.driverAdapterError?.cause?.constraint;
  return (
    constraint?.index === PERSON_KEY ||
    Boolean(constraint?.fields?.includes('user_id')) ||
    JSON.stringify(meta?.target ?? '').includes('user_id')
  );
}

/** D17-HIRE-002 to 005: record an existing school member as staff. */
@Injectable()
export class HireExistingMemberService {
  constructor(private readonly prisma: PrismaService) {}

  async candidates(scope: HiringScope, after?: string, limit = 50) {
    const found = await unrecordedMemberIds(
      this.prisma,
      scope,
      after,
      limit + 1,
    );
    const page = found.slice(0, limit);
    const profiles = await this.prisma.profiles.findMany({
      where: { tenant_id: scope.tenantId, id: { in: page } },
      select: { id: true, full_name: true },
      take: page.length,
    });
    const names = new Map(profiles.map((p) => [p.id, p.full_name]));
    return {
      items: page.map((userId) => ({
        userId,
        displayName: names.get(userId) ?? '',
      })),
      nextCursor: found.length > limit ? page[page.length - 1] : null,
      pagination: 'LIVE_KEYSET' as const,
    };
  }

  async hire(scope: HiringScope, requested: string) {
    const userId = canonicalPersonId(requested);
    // D17-HIRE-005: a staff row feeds readers that decide from it.
    if (userId === scope.actorId)
      throw new DomainException(
        ErrorCode.STAFF_SELF_HIRE_REFUSED,
        'Another administrator of the school records your staff record',
      );
    try {
      return await this.prisma.$transaction((tx) =>
        this.record(tx, scope, userId),
      );
    } catch (error) {
      // The institution was looked up first: this row is outside it.
      if (isPersonCollision(error)) throw notAvailable();
      throw error;
    }
  }

  private async record(
    tx: Prisma.TransactionClient,
    scope: HiringScope,
    userId: string,
  ) {
    const { tenantId, organizationId, actorId } = scope;
    // Every grant writer takes this lock: a revocation cannot slip between.
    await lockSchoolGrants(tx, tenantId, organizationId);
    await requireHiringAdministrator(tx, scope);
    const member = await isStaffMemberOfSchool(
      tenantId,
      organizationId,
      userId,
      new Date(),
      tx,
    );
    if (!member) throw new NotFoundException({ code: 'NOT_FOUND' });
    // D17-HIRE-006: always by tenant and person, never by person alone.
    const held = await tx.staff.findFirst({
      where: { tenant_id: tenantId, user_id: userId },
      select: { organization_id: true },
    });
    if (held)
      throw held.organization_id === organizationId
        ? alreadyRecorded()
        : atAnotherSchool();
    const seat = await holdSeatsInTransaction(
      tx,
      tenantId,
      QuotaCounterKey.MAX_STAFF,
      1,
      `staff-seat-tx:${randomUUID()}`,
      seatLimitDenial(QuotaCounterKey.MAX_STAFF),
    );
    const staff = await tx.staff.create({
      data: {
        tenant_id: tenantId,
        organization_id: organizationId,
        user_id: userId,
        profile_id: userId,
        // The same filled values POST /staff writes; the hire date stays empty.
        staff_number: generateStaffNumber(),
        employee_type: 'full_time',
        designation: 'Staff',
        phone: '',
        gender: 'not_specified',
        hire_date: null,
        date_of_birth: null,
        employment_status: 'active',
      },
      select: { id: true },
    });
    await commitHeldSeatsInTransaction(
      tx,
      tenantId,
      QuotaCounterKey.MAX_STAFF,
      seat.id,
      `staff:${staff.id}`,
      { tenantLocked: true },
    );
    await writeEmploymentAudit(tx, {
      tenantId,
      organizationId,
      actorId,
      action: 'staff.hire',
      resourceType: 'staff',
      resourceId: staff.id,
      changes: { grants_created: 0 },
    });
    return {
      staffId: staff.id,
      userId,
      organizationId,
      accessGranted: false as const,
    };
  }
}
