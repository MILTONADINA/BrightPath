import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRole } from '../../auth/roles.decorator';
import type { AppRole } from '../../auth/app-roles';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';

/** Leadership roles that may read ANY in-tenant staff member's leave data. */
const LEAVE_MANAGER_ROLES: readonly AppRole[] = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
];

/**
 * Top authorities that may sign off leave without a superior — exempt from the
 * self-approval bar (a school's OWNER/PRINCIPAL/ADMIN often has no one above
 * them). Everyone else who can reach approve/reject (notably HOD) must not act
 * on their OWN request. Normalized forms (school_admin→admin).
 */
const TOP_APPROVER_ROLES: readonly AppRole[] = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.DEPUTY_PRINCIPAL,
];

/** Express request carrying the JWT user + RolesGuard-attached tenant roles. */
type LeaveAuthRequest = Request & { userRoles?: AppRole[] };

/**
 * LeaveSelfStaffHelper — validates that a body-supplied staff_id belongs to the
 * caller's tenant AND to the caller themselves before a @SkipRoles leave
 * endpoint acts on it (R6-22). The leave create endpoint is auth-only (any
 * tenant role), so the target staff_id can never be trusted raw; it must be
 * proven self. callerUserId is the verified JWT subject (profiles.id), matched
 * against staff.user_id / staff.profile_id like StaffByUserService.
 */
@Injectable()
export class LeaveSelfStaffHelper {
  constructor(private prisma: PrismaService) {}

  async assertSelf(staffId: string, tenantId: string, callerUserId: string) {
    const staff = await this.prisma.staff.findFirst({
      where: { id: staffId, tenant_id: tenantId, deleted_at: null },
      select: { id: true, user_id: true, profile_id: true },
    });
    if (!staff) {
      throw new NotFoundException('Staff member not found');
    }
    if (staff.user_id !== callerUserId && staff.profile_id !== callerUserId) {
      throw new ForbiddenException(
        'You can only file a leave request for yourself',
      );
    }
  }

  /**
   * R39-01 — resolve the caller's own staff PK (staff.id) from their verified
   * JWT subject. staff_leave_requests.staff_id is a FK to staff.id, but the JWT
   * `sub` is the auth user id (== staff.user_id / staff.profile_id), a DIFFERENT
   * column. The self-service cancel path must filter ownership by the resolved
   * staff.id, not the raw sub, or it always 404s for the legitimate owner.
   */
  async resolveSelfStaffId(
    callerUserId: string,
    tenantId: string,
  ): Promise<string> {
    const staff = await this.prisma.staff.findFirst({
      where: {
        OR: [{ user_id: callerUserId }, { profile_id: callerUserId }],
        tenant_id: tenantId,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!staff) {
      throw new NotFoundException('Staff member not found');
    }
    return staff.id;
  }

  /**
   * R77 — object-level authz for the per-staff leave READ endpoints
   * (requests/staff/:staffId, balance/:staffId). A manager role (ADMIN /
   * PRINCIPAL / HOD) may read ANY in-tenant staffId. Everyone else (TEACHER and
   * the other support roles the @Roles set permits) is confined to their OWN
   * staff row, else any teacher could read a peer's leave history/balance. Roles
   * come from the tenant-scoped, normalized `req.userRoles` RolesGuard attaches.
   * The caller's own staff PK is resolved from their JWT subject first (sub ==
   * staff.user_id/profile_id, a DIFFERENT column than the staff PK in :staffId),
   * then compared PK-to-PK — a raw sub === staffId compare would never match.
   */
  async assertManagerOrSelf(
    req: LeaveAuthRequest,
    staffId: string,
  ): Promise<void> {
    const roles = req.userRoles ?? [];
    const tenantId = requireTenantId(req.user?.tenant_id);
    if (roles.some((r) => LEAVE_MANAGER_ROLES.includes(r))) {
      const target = await this.prisma.staff.findFirst({
        where: { id: staffId, tenant_id: tenantId, deleted_at: null },
        select: { id: true },
      });
      if (!target) throw new NotFoundException('Staff member not found');
      return;
    }
    const ownStaffId = await this.resolveSelfStaffId(
      requireActorId(req.user?.sub),
      tenantId,
    );
    if (ownStaffId !== staffId) {
      throw new ForbiddenException(
        'You can only view your own leave information',
      );
    }
  }

  /**
   * R62 — segregation of duties on leave approve/reject/deny. A non-top-authority
   * approver (e.g. HOD, who the @Roles set permits) must not sign off their OWN
   * request. Resolves the approver's staff.id (JWT sub == staff.user_id/
   * profile_id, a DIFFERENT column than staff.id) and blocks when it equals the
   * request's owner. Top authorities (ADMIN/PRINCIPAL/OWNER/DEPUTY) are exempt —
   * they may have no superior. No staff record ⇒ can't be the owner ⇒ allowed.
   */
  async assertNotSelfApproval(
    requestStaffId: string | null,
    tenantId: string,
    approverId: string,
    approverRoles?: readonly AppRole[],
  ): Promise<void> {
    if ((approverRoles ?? []).some((r) => TOP_APPROVER_ROLES.includes(r))) {
      return;
    }
    if (!requestStaffId) return;
    const ownStaff = await this.prisma.staff.findFirst({
      where: {
        OR: [{ user_id: approverId }, { profile_id: approverId }],
        tenant_id: tenantId,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (ownStaff && ownStaff.id === requestStaffId) {
      throw new ForbiddenException(
        'You cannot approve or reject your own leave request',
      );
    }
  }
}
