import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '../auth/roles.decorator';
import { Prisma } from '@prisma/client';
import { deleteActivityLocked } from './activities-delete.helper';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import {
  ACTIVITIES_OPERATOR_ROLES,
  ACTIVITIES_READ_ROLES,
} from './activities-access';
import {
  assertCoordinatorInSchool,
  findScopedActivity,
} from './activities-core-read.helper';
import { computeScopedActivitiesStats } from './activities-stats-scope.helper';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';
import { findAcademicIdPage } from '../academic/academic-id-page.helper';
export interface ActivityCreateInput {
  tenant_id: string;
  actor_user_id: string;
  activity_name: string;
  activity_type: string;
  description?: string;
  coordinator_id?: string;
  meeting_schedule?: string;
  location?: string;
  max_participants?: number;
  status?: string;
}
/** Filters plus the keyset window of the activity list (LIVE_KEYSET). */
export interface ActivityListFilters {
  category?: string;
  status?: string;
  search?: string;
  limit?: number;
  after?: string;
}
@Injectable()
export class ActivitiesCoreService {
  constructor(private prisma: PrismaService) {}
  // organization_id comes from the caller's route-authorizing school row and
  // coordinator_id is validated in that school. Explicit mapping also prevents
  // DTO/Prisma name drift; max_participants maps to max_members (R51-02).
  async createActivity(data: ActivityCreateInput) {
    const organizationId = await resolveActorCapabilityOrganizationId(
      this.prisma,
      data.tenant_id,
      data.actor_user_id,
      ACTIVITIES_OPERATOR_ROLES,
    );
    if (data.coordinator_id) {
      await assertCoordinatorInSchool(
        this.prisma,
        data.tenant_id,
        organizationId,
        data.coordinator_id,
      );
    }
    return this.prisma.extra_curricular_activities.create({
      data: {
        tenant_id: data.tenant_id,
        organization_id: organizationId,
        activity_name: data.activity_name,
        activity_type: data.activity_type,
        description: data.description ?? null,
        coordinator_id: data.coordinator_id ?? null,
        meeting_schedule: data.meeting_schedule ?? null,
        location: data.location ?? null,
        max_members: data.max_participants ?? null,
        ...(data.status ? { status: data.status } : {}),
      },
    });
  }
  async findAllActivities(
    tenantId: string,
    filters: ActivityListFilters,
    actorUserId: string,
  ) {
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      ACTIVITIES_READ_ROLES,
    );
    const where: Prisma.extra_curricular_activitiesWhereInput = {
      tenant_id: tenantId,
      ...(scope.tenantWide
        ? {}
        : { organization_id: { in: scope.organizationIds } }),
    };
    if (filters.category) where.activity_type = filters.category;
    if (filters.status) where.status = filters.status;
    if (filters.search) {
      where.OR = [
        { activity_name: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }
    return findAcademicIdPage({
      where,
      query: filters,
      find: (args) =>
        this.prisma.extra_curricular_activities.findMany({
          ...args,
          include: {
            _count: {
              select: {
                activity_participation: {
                  where: { tenant_id: tenantId, status: 'active' },
                },
                activity_sessions: { where: { tenant_id: tenantId } },
              },
            },
          },
        }),
      count: (w) => this.prisma.extra_curricular_activities.count({ where: w }),
    });
  }

  findActivityById(
    id: string,
    tenantId: string,
    actorUserId: string,
    capabilityRoles: readonly string[] = ACTIVITIES_READ_ROLES,
  ) {
    return findScopedActivity(
      this.prisma,
      id,
      tenantId,
      actorUserId,
      capabilityRoles,
    );
  }
  async updateActivity(
    id: string,
    tenantId: string,
    data: Prisma.extra_curricular_activitiesUncheckedUpdateInput,
    actorUserId: string,
  ) {
    const activity = await this.findActivityById(
      id,
      tenantId,
      actorUserId,
      ACTIVITIES_OPERATOR_ROLES,
    );
    // Mirror createActivity: a client-supplied coordinator_id is a staff FK that
    // must be validated in the activity's school (Prisma bypasses RLS).
    if (typeof data.coordinator_id === 'string') {
      await assertCoordinatorInSchool(
        this.prisma,
        tenantId,
        activity.organization_id,
        data.coordinator_id,
      );
    }
    return this.prisma.extra_curricular_activities.update({
      where: {
        id,
        tenant_id: tenantId,
        organization_id: activity.organization_id,
      },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteActivity(id: string, tenantId: string, actorUserId: string) {
    const activity = await this.findActivityById(id, tenantId, actorUserId, [
      UserRole.ADMIN,
    ]);
    // R72 cascade guard, now race-free: both child FKs are onDelete: Cascade, so
    // the dependent count and the delete must run under one FOR UPDATE lock on
    // the activity (see activities-delete.helper.ts).
    return deleteActivityLocked(
      this.prisma,
      id,
      tenantId,
      activity.organization_id,
    );
  }

  getActivitiesStats(tenantId: string, actorUserId: string) {
    return computeScopedActivitiesStats(this.prisma, tenantId, actorUserId);
  }
}
