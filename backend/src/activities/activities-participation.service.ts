import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import {
  assertActivityHasCapacity,
  reviveParticipation,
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
    return this.prisma.$transaction(
      async (tx) => {
        let academicYearId = data.academicYearId;
        if (!academicYearId) {
          const currentYear = await tx.academic_years.findFirst({
            where: { tenant_id: data.tenantId, is_current: true },
            select: { id: true },
          });
          if (!currentYear)
            throw new BadRequestException(
              'No current academic year found. Please specify academicYearId.',
            );
          academicYearId = currentYear.id;
        }
        const existing = await tx.activity_participation.findFirst({
          where: {
            student_id: data.studentId,
            activity_id: data.activityId,
            academic_year_id: academicYearId,
            tenant_id: data.tenantId,
          },
        });
        if (existing?.status === 'active')
          throw new BadRequestException(
            'Student already enrolled in this activity',
          );
        await assertActivityHasCapacity(
          tx,
          data.activityId,
          data.tenantId,
          activity.max_members,
        );
        if (existing) {
          return tx.activity_participation.update({
            where: {
              id: existing.id,
              tenant_id: data.tenantId,
              activity_id: data.activityId,
            },
            data: {
              status: 'active',
              role: data.role || 'member',
              joined_date: joinedDate,
              // A stale left_date (< new joined_date) would exclude the student
              // from every session roster (attendance roster check).
              left_date: null,
            },
          });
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
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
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
    return this.prisma.activity_participation.update({
      where: {
        id: participationId,
        tenant_id: tenantId,
        activity_id: participation.activity_id,
      },
      data: {
        status: 'inactive',
        left_date: await startOfTenantLocalDay(this.prisma, tenantId),
      },
    });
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
    if (data.status === 'active' && participation.status !== 'active')
      return reviveParticipation(
        this.prisma,
        id,
        tenantId,
        participation.activity_id,
        data,
      );
    return this.prisma.activity_participation.update({
      where: {
        id,
        tenant_id: tenantId,
        activity_id: participation.activity_id,
      },
      data: { ...data, updated_at: new Date() },
    });
  }
  async findParticipation(
    tenantId: string,
    filters: ParticipationListFilters,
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
      this.prisma.activity_participation.findMany({
        where: { student_id: studentId, tenant_id: tenantId, status: 'active' },
        include: { extra_curricular_activities: true },
        take: 100,
      }),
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
