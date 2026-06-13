import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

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
}
