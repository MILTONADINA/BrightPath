import { Injectable, BadRequestException, Inject } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { UpdateStaffDto } from './dto/update-staff.dto';
import { buildStaffUpdateData } from './staff-update.helper';
import { offboardStaffWithRoleCeiling } from './staff-offboarding-authorization.helper';
import { STAFF_RECORD_INCLUDE } from './staff-record-include';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  NO_STAFF_ORGANIZATION_SCOPE,
  staffTenantRelationWhere,
  staffOrganizationScopeWhere,
} from './staff-organization-scope.helper';
import { updateActiveStaffAtomically } from './staff-atomic-update.helper';
import { getStaffStats } from './staff-stats.helper';
import {
  cohortListMeta,
  readListSnapshot,
} from '../common/list-snapshot.helper';

/** findAll/findOne/update/remove/getStats split from StaffCoreService. */
@Injectable()
export class StaffCoreCrudService {
  constructor(
    private prisma: PrismaService,
    @Inject('SUPABASE_CLIENT') private supabase: SupabaseClient,
  ) {}

  async getStats(
    tenantId: string,
    organizationId?: string,
    organizationScope: ActorOrganizationScope = NO_STAFF_ORGANIZATION_SCOPE,
  ) {
    return getStaffStats(
      this.prisma,
      tenantId,
      organizationId,
      organizationScope,
    );
  }

  async findAll(params: {
    tenantId: string;
    organizationId?: string;
    employmentType?: string;
    employmentStatus?: string;
    department?: string;
    isTeachingStaff?: boolean;
    search?: string;
    page?: number;
    limit?: number;
    organizationScope?: ActorOrganizationScope;
  }) {
    const {
      tenantId,
      organizationId,
      employmentType,
      employmentStatus,
      department,
      isTeachingStaff,
      search,
      page = 1,
      limit = 50,
      organizationScope = NO_STAFF_ORGANIZATION_SCOPE,
    } = params;
    const where: Prisma.staffWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
      ...staffTenantRelationWhere(
        tenantId,
        staffOrganizationScopeWhere(organizationScope, organizationId),
      ),
    };

    if (employmentType) where.employee_type = employmentType;
    if (employmentStatus) where.employment_status = employmentStatus;
    if (department) where.department = department;
    // "Teaching" = the linked user has a subject_assignments row (teacher_user_id
    // → staff.user_id), mirroring getStats. Filtered DB-side via the
    // users→subject_assignments relation so BOTH the returned page and the
    // reported total reflect the full population — a capped distinct-id list
    // truncated tenants with >N teachers.
    if (isTeachingStaff !== undefined) {
      where.users = {
        is: {
          tenant_id: tenantId,
          subject_assignments: isTeachingStaff
            ? { some: { tenant_id: tenantId } }
            : { none: { tenant_id: tenantId } },
        },
      };
    }
    if (search) {
      where.OR = [
        { staff_number: { contains: search, mode: 'insensitive' } },
        { designation: { contains: search, mode: 'insensitive' } },
        { profiles: { full_name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const skip = (page - 1) * limit;
    // US-52.1 / FR-002: rows and cohort count share one REPEATABLE READ snapshot.
    const snapshot = await readListSnapshot(this.prisma, async (tx) => {
      const [rows, count] = await Promise.all([
        tx.staff.findMany({
          where,
          take: limit,
          skip,
          include: STAFF_RECORD_INCLUDE,
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        }),
        tx.staff.count({ where }),
      ]);
      return { rows, count };
    });
    const { rows: data, count: total } = snapshot.value;

    return {
      data,
      meta: cohortListMeta({
        page,
        limit,
        cohortTotal: total,
        pageCount: data.length,
        asOf: snapshot.as_of,
        scope: {
          tenant_id: tenantId,
          organization_scope: organizationScope,
          organization_id: organizationId ?? null,
          employmentType: employmentType ?? null,
          employmentStatus: employmentStatus ?? null,
          department: department ?? null,
          isTeachingStaff: isTeachingStaff ?? null,
          search: search ?? null,
        },
      }),
    };
  }

  async findOne(
    id: string,
    tenantId: string,
    organizationScope: ActorOrganizationScope = NO_STAFF_ORGANIZATION_SCOPE,
  ) {
    return this.prisma.staff.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        deleted_at: null,
        ...staffTenantRelationWhere(
          tenantId,
          staffOrganizationScopeWhere(organizationScope),
        ),
      },
      include: STAFF_RECORD_INCLUDE,
    });
  }

  async update(
    id: string,
    tenantId: string,
    dto: UpdateStaffDto,
    organizationScope: ActorOrganizationScope = NO_STAFF_ORGANIZATION_SCOPE,
  ) {
    if (dto.employment_status === 'terminated') {
      throw new BadRequestException(
        'Terminate staff through DELETE /staff/:id so identity access is revoked',
      );
    }
    // Explicit allowlist mapped to REAL `staff` columns — never spread the DTO
    // raw into prisma.staff.update (mirrors ClinicVisitsService.update).
    return updateActiveStaffAtomically(
      this.prisma,
      id,
      tenantId,
      organizationScope,
      buildStaffUpdateData(dto),
    );
  }

  /** Tombstone the HR row and revoke identity without erasing history. */
  async remove(id: string, tenantId: string, actorUserId: string) {
    const existing = await this.prisma.staff.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
    });
    if (!existing) throw new BadRequestException('Staff member not found');
    return offboardStaffWithRoleCeiling(
      this.prisma,
      this.supabase,
      existing,
      tenantId,
      actorUserId,
    );
  }
}
