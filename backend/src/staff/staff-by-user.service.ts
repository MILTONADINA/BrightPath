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
      // PII clamp: never project salary / national_id / bank_* / tax_pin /
      // nssf / nhif / tsc / date_of_birth / address / emergency_* /
      // phone_secondary — this endpoint is exposed to TEACHER/HOD (see
      // StaffByUserController @Roles), so the SELECT (not the role) is the
      // guarantee that compensation/identity data never leaves. Mirrors the
      // safe profile projection used by staff-hod.service.eligibleHod.
      // Consumers (portal teacher-portal / timetable) read only `id`.
      select: {
        id: true,
        user_id: true,
        profile_id: true,
        tenant_id: true,
        organization_id: true,
        staff_number: true,
        employee_type: true,
        designation: true,
        department: true,
        employment_status: true,
        hire_date: true,
        profiles: { select: { id: true, full_name: true, email: true } },
      },
    });
    return staff ?? null;
  }
}
