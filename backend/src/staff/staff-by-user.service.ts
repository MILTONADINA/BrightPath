import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { staffTenantRelationWhere } from './staff-organization-scope.helper';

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
        ...staffTenantRelationWhere(callerTenantId),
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

  /**
   * Lists teaching staff for the caller's tenant as `{ id, full_name }`.
   *
   * `id` is the AUTH USER id (staff.user_id, falling back to profile_id) — NOT
   * the staff record id — because timetable entries reference the teacher by
   * user id (`timetable_entries.teacher_id = users.id`). The timetable teacher
   * dropdown selects this id and feeds it straight to
   * GET /timetables/teacher/:teacherId/schedule, so returning the staff id here
   * would silently load an empty schedule. Teaching staff = staff with at least
   * one subject assignment, mirroring the `getStats` "teaching" count.
   */
  async listTeachers(
    tenantId: string,
  ): Promise<Array<{ id: string; full_name: string }>> {
    if (!tenantId) return [];
    // "Teaching" = has a row in subject_assignments (what the assign-subject
    // writer populates), NOT staff_subject_assignments (never written) — the old
    // filter returned an empty teacher list app-wide. Match by teacher_user_id.
    const rows = await this.prisma.staff.findMany({
      // INV-TRUTH-004: qualify teaching staff through the populated assignment
      // relation before take:100; duplicate assignments cannot consume a cap.
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        ...staffTenantRelationWhere(tenantId),
        users: {
          is: {
            tenant_id: tenantId,
            subject_assignments: { some: { tenant_id: tenantId } },
          },
        },
      },
      take: 100,
      select: {
        user_id: true,
        profile_id: true,
        profiles: { select: { full_name: true } },
      },
      orderBy: { profiles: { full_name: 'asc' } },
    });
    return rows
      .map((r) => ({
        id: r.user_id ?? r.profile_id ?? '',
        full_name: r.profiles?.full_name ?? 'Unnamed',
      }))
      .filter((t) => t.id !== '');
  }
}
