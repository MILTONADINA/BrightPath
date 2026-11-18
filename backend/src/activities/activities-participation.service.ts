import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import {
  assertActivityHasCapacity,
  currentAcademicYearId,
  failClosedOnUnscopedSlot,
  findStudentActiveParticipations,
  participationLeaf,
  reviveParticipation,
  updateScopedParticipation,
} from './activities-participation.helpers';
import * as access from './activities-access';
import {
  assertActivityStudentScope,
  assertActivityStudentReadScope,
  assertParticipationScope,
} from './activities-participation-scope.helper';
import {
  listActivityParticipation,
  ParticipationListFilters,
} from './activities-participation-page.helper';
@Injectable()
export class ActivitiesParticipationService {
  constructor(private prisma: PrismaService) {}
  async enrollStudent(data: {
    studentId: string;
    activityId: string;
    role?: string;
    tenantId: string;
    academicYearId?: string;
    actorUserId: string;
  }) {
    const activity = await assertActivityStudentScope(
      this.prisma,
      data.tenantId,
      data.actorUserId,
      data.studentId,
      data.activityId,
      access.ACTIVITIES_OPERATOR_ROLES,
    );
    const joinedDate = await startOfTenantLocalDay(this.prisma, data.tenantId);
    // FR-008: the leaf is the activity's own school, resolved and scope-checked above.
    const leaf = {
      tenantId: data.tenantId,
      organizationId: activity.organization_id,
    };
    return this.prisma
      .$transaction(
        async (tx) => {
          const academicYearId =
            data.academicYearId ??
            (await currentAcademicYearId(tx, data.tenantId));
          const existing = await tx.activity_participation.findFirst({
            where: {
              student_id: data.studentId,
              activity_id: data.activityId,
              academic_year_id: academicYearId,
              tenant_id: data.tenantId,
              organization_id: leaf.organizationId,
            },
          });
          if (existing?.status === 'active')
            throw new BadRequestException(
              'Student already enrolled in this activity',
            );
          await assertActivityHasCapacity(
            tx,
            data.activityId,
            leaf,
            activity.max_members,
          );
          if (existing) {
            return updateScopedParticipation(
              tx,
              existing.id,
              data.activityId,
              leaf,
              {
                status: 'active',
                role: data.role || 'member',
                joined_date: joinedDate,
              },
            );
          }
          return tx.activity_participation.create({
            data: {
              student_id: data.studentId,
              activity_id: data.activityId,
              academic_year_id: academicYearId,
              role: data.role || 'member',
              status: 'active',
              joined_date: joinedDate,
              tenant_id: data.tenantId,
              organization_id: leaf.organizationId,
            },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      )
      .catch(failClosedOnUnscopedSlot);
  }
  async unenrollStudent(
    participationId: string,
    tenantId: string,
    actorUserId: string,
  ) {
    const participation = await assertParticipationScope(
      this.prisma,
      tenantId,
      actorUserId,
      participationId,
      access.ACTIVITIES_OPERATOR_ROLES,
    );
    return updateScopedParticipation(
      this.prisma,
      participationId,
      participation.activity_id,
      participationLeaf(tenantId, participation),
      {
        status: 'inactive',
        left_date: await startOfTenantLocalDay(this.prisma, tenantId),
      },
    );
  }
  async updateParticipation(
    id: string,
    tenantId: string,
    data: Prisma.activity_participationUncheckedUpdateInput,
    actorUserId: string,
  ) {
    const participation = await assertParticipationScope(
      this.prisma,
      tenantId,
      actorUserId,
      id,
      access.ACTIVITIES_OPERATOR_ROLES,
    );
    const leaf = participationLeaf(tenantId, participation);
    if (data.status === 'active' && participation.status !== 'active')
      return reviveParticipation(
        this.prisma,
        id,
        leaf,
        participation.activity_id,
        data,
      );
    return updateScopedParticipation(
      this.prisma,
      id,
      participation.activity_id,
      leaf,
      data,
    );
  }

  async findParticipation(
    tenantId: string,
    filters: ParticipationListFilters | undefined,
    actorUserId: string,
  ) {
    return listActivityParticipation(
      this.prisma,
      tenantId,
      filters,
      actorUserId,
    );
  }
  async getStudentActivities(
    studentId: string,
    tenantId: string,
    actorUserId: string,
  ) {
    await assertActivityStudentReadScope(
      this.prisma,
      tenantId,
      actorUserId,
      studentId,
      access.ACTIVITIES_READ_ROLES,
    );
    const [participation, houseAssignment] = await Promise.all([
      findStudentActiveParticipations(this.prisma, tenantId, studentId),
      this.prisma.student_house_assignments.findFirst({
        where: { student_id: studentId, tenant_id: tenantId },
        include: { houses: true },
        orderBy: { created_at: 'desc' },
      }),
    ]);
    return {
      activities: participation.map((p) => ({
        ...p.extra_curricular_activities,
        role: p.role,
        joinedDate: p.joined_date,
      })),
      house: houseAssignment?.houses,
    };
  }
}
