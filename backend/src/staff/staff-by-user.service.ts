import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * StaffByUserService — resolves the staff record for an authenticated user id.
 *
 * The auth user id equals profiles.id, which the staff table references via
 * BOTH user_id (populated on create) and profile_id (legacy/alt). We match on
 * either so the lookup is robust regardless of which column is populated, and
 * always scope by the caller's tenant to prevent cross-tenant reads.
 */
@Injectable()
export class StaffByUserService {
  constructor(private prisma: PrismaService) {}

  async findByUserId(userId: string, callerTenantId: string) {
    if (!userId || !callerTenantId) return null;
    const staff = await this.prisma.staff.findFirst({
      where: {
        tenant_id: callerTenantId,
        deleted_at: null,
        OR: [{ user_id: userId }, { profile_id: userId }],
      },
      include: { profiles: true },
    });
    return staff ?? null;
  }
}
