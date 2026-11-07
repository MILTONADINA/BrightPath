import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { deleteActivityLocked } from './activities-delete.helper';
import { APPLIED_ACTIVITY_SESSION_SELECT } from './activities-applied-session-select.helper';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import {
  ACTIVITIES_OPERATOR_ROLES,
  ACTIVITIES_READ_ROLES,
} from './activities-access';
import { computeScopedActivitiesStats } from './activities-stats-scope.helper';
import { activityOrganizationWhere } from './activities-scope.helper';
import { UserRole } from '../auth/roles.decorator';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';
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
      const staff = await this.prisma.staff.findFirst({
        where: {
          id: data.coordinator_id,
          tenant_id: data.tenant_id,
          organization_id: organizationId,
          deleted_at: null,
        },
        select: { id: true },
      });
      if (!staff) throw new NotFoundException('Coordinator not found');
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
    filters:
      { category?: string; status?: string; search?: string } | undefined,
    page = 1,
    limit = 25,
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
    if (filters?.category) where.activity_type = filters.category;
    if (filters?.status) where.status = filters.status;
    if (filters?.search) {
      where.OR = [
        { activity_name: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }
    const [data, total] = await Promise.all([
      this.prisma.extra_curricular_activities.findMany({
        where,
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
        orderBy: [{ activity_name: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.extra_curricular_activities.count({ where }),
    ]);

    return {
      data,
      meta: { total, page, limit, hasMore: page * limit < total },
    };
  }

  async findActivityById(
    id: string,
    tenantId: string,
    actorUserId: string,
    capabilityRoles: readonly string[] = ACTIVITIES_READ_ROLES,
  ) {
    const schoolWhere = await activityOrganizationWhere(
      this.prisma,
      tenantId,
      actorUserId,
      capabilityRoles,
    );
    const activity = await this.prisma.extra_curricular_activities.findFirst({
      where: { id, tenant_id: tenantId, ...schoolWhere },
      include: {
        activity_participation: {
          where: {
            tenant_id: tenantId,
            status: 'active',
            students: { tenant_id: tenantId },
          },
          // PII clamp: participant list renders name/admission only — never
          // date_of_birth/national_id/guardian_*/address (STUDENT-reachable).
          include: { students: { select: STUDENT_IDENTITY_SELECT } },
        },
        activity_sessions: {
          select: APPLIED_ACTIVITY_SESSION_SELECT,
          where: { tenant_id: tenantId },
          orderBy: { session_date: 'desc' },
          take: 10,
        },
      },
    });
    if (!activity) throw new NotFoundException('Activity not found');
    return activity;
  }
  async updateActivity(
    id: string,
    tenantId: string,
    actorUserId: string,
    data: Prisma.extra_curricular_activitiesUncheckedUpdateInput,
  ) {
    await this.findActivityById(
      id,
      tenantId,
      actorUserId,
      ACTIVITIES_OPERATOR_ROLES,
    );
    // Mirror createActivity: a client-supplied coordinator_id is a staff FK that
    // must be validated in-tenant (Prisma bypasses RLS) before the write.
    if (typeof data.coordinator_id === 'string') {
      const staff = await this.prisma.staff.findFirst({
        where: {
          id: data.coordinator_id,
          tenant_id: tenantId,
          deleted_at: null,
        },
        select: { id: true },
      });
      if (!staff) throw new NotFoundException('Coordinator not found');
    }
    return this.prisma.extra_curricular_activities.update({
      where: { id, tenant_id: tenantId },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteActivity(id: string, tenantId: string, actorUserId: string) {
    await this.findActivityById(id, tenantId, actorUserId, [UserRole.ADMIN]);
    // R72 cascade guard, now race-free: both child FKs are onDelete: Cascade, so
    // the dependent count and the delete must run under one FOR UPDATE lock on
    // the activity (see activities-delete.helper.ts).
    return deleteActivityLocked(this.prisma, id, tenantId);
  }

  getActivitiesStats(tenantId: string, actorUserId: string) {
    return computeScopedActivitiesStats(this.prisma, tenantId, actorUserId);
  }
}
