import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { normalizeRole } from '../auth/app-roles';
import { ATTENDANCE_APPROVER_ROLES } from './attendance-access';

/**
 * INV-AUTHZ-037: only an approver may write status 'approved' into a register.
 * Every path that can set the status (PATCH, sync update, sync create) calls
 * this before any write, so a teacher cannot lock their own register.
 */
export function assertCanApproveAttendance(
  status: string | undefined,
  roles?: string[],
): void {
  if (status !== 'approved') return;
  const approver = (roles ?? []).some((role) => {
    const normalized = normalizeRole(role);
    return (
      normalized !== null && ATTENDANCE_APPROVER_ROLES.includes(normalized)
    );
  });
  if (!approver) {
    throw new ForbiddenException(
      'Only a school leader may approve an attendance register',
    );
  }
}

/**
 * INV-AUTHZ-037: approval is a transition on a register that already exists.
 * A register created as approved would bypass the approver gate and the
 * entry-before-approval ordering, so creation refuses it for every role.
 */
export function assertNotCreatedApproved(status: string | undefined): void {
  if (status === 'approved') {
    throw new BadRequestException(
      'An attendance register cannot be created as approved; submit it, then approve it',
    );
  }
}
