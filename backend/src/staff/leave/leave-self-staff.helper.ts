import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { normalizeRole, type AppRole } from '../../auth/app-roles';
import { MANAGER_ROLES } from '../dto/work-and-leave.dto';

/**
 * LeaveSelfStaffHelper — proves who a leave endpoint is acting for.
 *
 * A body-supplied staff_id is never trusted (R6-22): it must belong to the
 * caller's tenant AND to the caller themselves before a @SkipRoles endpoint acts
 * on it. callerUserId is the verified JWT subject (profiles.id), matched against
 * staff.user_id / staff.profile_id like StaffByUserService. Manager access is
 * scoped to the leaf school: a manager of one school is told another school's
 * staff or request does not exist (feature 43, ADR-006).
 */
@Injectable()
export class LeaveSelfStaffHelper {
  constructor(private prisma: PrismaService) {}

  async assertSelf(staffId: string, tenantId: string, callerUserId: string) {
    const staff = await this.prisma.staff.findFirst({
      where: { id: staffId, tenant_id: tenantId, deleted_at: null },
      select: {
        id: true,
        user_id: true,
        profile_id: true,
        organization_id: true,
      },
    });
    if (!staff) {
      throw new NotFoundException('Staff member not found');
    }
    if (staff.user_id !== callerUserId && staff.profile_id !== callerUserId) {
      throw new ForbiddenException(
        'You can only file a leave request for yourself',
      );
    }
    return staff;
  }

  /**
   * R39-01 — resolve the caller's own staff PK (staff.id) from their verified
   * JWT subject. staff_leave_requests.staff_id is a FK to staff.id, but the JWT
   * `sub` is the auth user id (== staff.user_id / staff.profile_id), a DIFFERENT
   * column. Null when the caller has no staff record (an administrator).
   */
  async findSelfStaffId(
    callerUserId: string,
    tenantId: string,
  ): Promise<string | null> {
    const staff = await this.prisma.staff.findFirst({
      where: {
        OR: [{ user_id: callerUserId }, { profile_id: callerUserId }],
        tenant_id: tenantId,
        deleted_at: null,
      },
      select: { id: true },
    });
    return staff?.id ?? null;
  }

  /** As {@link findSelfStaffId}, but a caller with no staff row is a 404. */
  async resolveSelfStaffId(
    callerUserId: string,
    tenantId: string,
  ): Promise<string> {
    const id = await this.findSelfStaffId(callerUserId, tenantId);
    if (!id) {
      throw new NotFoundException('Staff member not found');
    }
    return id;
  }

  /** The leaf school of a staff member in this tenant. */
  async organizationOfStaff(
    staffId: string,
    tenantId: string,
  ): Promise<string> {
    const staff = await this.prisma.staff.findFirst({
      where: { id: staffId, tenant_id: tenantId },
      select: { organization_id: true },
    });
    if (!staff) {
      throw new NotFoundException('Staff member not found');
    }
    return staff.organization_id;
  }

  /** The auth user id of a staff member (the requester of their own leave). */
  async userIdOfStaff(staffId: string, tenantId: string): Promise<string> {
    const staff = await this.prisma.staff.findFirst({
      where: { id: staffId, tenant_id: tenantId },
      select: { user_id: true },
    });
    if (!staff) {
      throw new NotFoundException('Staff member not found');
    }
    return staff.user_id;
  }

  /**
   * The leaves where the caller holds one of `allowed`: `groupRoot` is a
   * tenant-wide grant (organization_id NULL), `leaves` are the named leaf schools.
   */
  async managedScope(
    tenantId: string,
    callerUserId: string,
    allowed: readonly AppRole[] = MANAGER_ROLES,
  ): Promise<{ groupRoot: boolean; leaves: string[] }> {
    const rows = await this.prisma.user_roles.findMany({
      where: { user_id: callerUserId, tenant_id: tenantId },
      select: { role: true, organization_id: true },
      take: 100,
    });
    let groupRoot = false;
    const leaves = new Set<string>();
    for (const row of rows) {
      const role = normalizeRole(row.role);
      if (!role || !allowed.includes(role)) continue;
      if (row.organization_id === null) groupRoot = true;
      else leaves.add(row.organization_id);
    }
    return { groupRoot, leaves: [...leaves] };
  }

  /**
   * Does the caller hold one of `allowed` for the leaf school (or tenant-wide)?
   * Another leaf's manager is answered exactly like a missing record.
   */
  async assertScope(
    tenantId: string,
    callerUserId: string,
    organizationId: string | null,
    allowed: readonly AppRole[] = MANAGER_ROLES,
  ): Promise<void> {
    const scope = await this.managedScope(tenantId, callerUserId, allowed);
    if (
      !scope.groupRoot &&
      (organizationId === null || !scope.leaves.includes(organizationId))
    ) {
      throw new NotFoundException('Leave request not found');
    }
  }

  /**
   * R77 — object-level authz for the per-staff leave READ endpoints
   * (requests/staff/:staffId, balance/:staffId). A staff member reads their OWN
   * rows; a manager of the staff member's leaf school reads that school's staff.
   * Anyone else (a peer, another school's manager) is told the staff member does
   * not exist. The caller's own staff PK is resolved from their JWT subject
   * first and compared PK-to-PK; manager scope comes from the tenant's role
   * grants, not from a client-supplied value.
   */
  async assertManagerOrSelf(
    actor: { tenantId: string; userId: string },
    staffId: string,
  ): Promise<void> {
    const target = await this.prisma.staff.findFirst({
      where: { id: staffId, tenant_id: actor.tenantId, deleted_at: null },
      select: { id: true, organization_id: true },
    });
    if (!target) throw new NotFoundException('Staff member not found');
    const own = await this.findSelfStaffId(actor.userId, actor.tenantId);
    if (own === target.id) return;
    await this.assertScope(
      actor.tenantId,
      actor.userId,
      target.organization_id,
    );
  }
}
