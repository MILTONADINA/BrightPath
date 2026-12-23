import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { canonicalPersonId } from '../../auth/canonical-ids.helper';
import { SCHOOL_ROLES } from '../../auth/role-grants/first-school-role.catalogue';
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

const BATCH = 100;
/** A school with more grant holders than this is not answered silently short. */
const MAX_BATCHES = 50;

const alreadyRecorded = () =>
  new DomainException(
    ErrorCode.STAFF_RECORD_ALREADY_EXISTS,
    'This person already has a staff record',
  );

/** Only the one-row-per-person key; another unique collision is not this. */
const isPersonCollision = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002' &&
  JSON.stringify(error.meta?.target ?? '').includes('user_id');

/** D17-HIRE-002 to 005: record an existing school member as staff. */
@Injectable()
export class HireExistingMemberService {
  constructor(private readonly prisma: PrismaService) {}

  async candidates(scope: HiringScope, after?: string, limit = 50) {
    const found = await this.memberIds(scope, after, limit + 1);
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

  /** Live staff members of the school without a staff row there, by id. */
  private async memberIds(
    { tenantId, organizationId }: HiringScope,
    after: string | undefined,
    wanted: number,
  ): Promise<string[]> {
    const found: string[] = [];
    const now = new Date();
    let cursor = after && canonicalPersonId(after);
    for (let batch = 0; batch < MAX_BATCHES; batch++) {
      const rows = await this.prisma.access_grants.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          scope_kind: 'SCHOOL',
          status: 'ACTIVE',
          role: { in: [...SCHOOL_ROLES] },
          effective_from: { lte: now },
          OR: [{ effective_to: null }, { effective_to: { gt: now } }],
          ...(cursor ? { principal_id: { gt: cursor } } : {}),
        },
        select: { principal_id: true },
        distinct: ['principal_id'],
        orderBy: { principal_id: 'asc' },
        take: BATCH,
      });
      const ids = rows.map((row) => row.principal_id);
      const staffed = await this.prisma.staff.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          user_id: { in: ids },
        },
        select: { user_id: true },
        take: BATCH,
      });
      const recorded = new Set(staffed.map((row) => row.user_id));
      for (const id of ids) {
        if (recorded.has(id)) continue;
        const member = await isStaffMemberOfSchool(
          tenantId,
          organizationId,
          id,
          now,
          this.prisma,
        );
        if (member) found.push(id);
        if (found.length === wanted) return found;
      }
      if (rows.length < BATCH) return found;
      cursor = ids[ids.length - 1];
    }
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'The member list exceeds its bound',
    );
  }

  async hire(scope: HiringScope, requested: string) {
    const userId = canonicalPersonId(requested);
    try {
      return await this.prisma.$transaction((tx) =>
        this.record(tx, scope, userId),
      );
    } catch (error) {
      if (isPersonCollision(error)) throw alreadyRecorded();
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
    const existing = await tx.staff.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        user_id: userId,
      },
      select: { id: true },
    });
    if (existing) throw alreadyRecorded();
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
