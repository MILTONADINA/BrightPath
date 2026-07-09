import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import {
  assertActivityHasCapacity,
  reviveParticipation,
} from './activities-participation.helpers';

@Injectable()
export class ActivitiesParticipationService {
  constructor(private prisma: PrismaService) {}

  async enrollStudent(data: {
    studentId: string;
    activityId: string;
    role?: string;
    tenantId: string;
    academicYearId?: string;
  }) {
    // Tenant guard: Prisma bypasses RLS, so confirm BOTH the student and
    // activity ids belong to the caller's tenant (404 on miss) before the write
    // — else a tenant-A row could reference tenant-B data and leak PII.
    const [student, activity] = await Promise.all([
      this.prisma.students.findFirst({
        where: {
          id: data.studentId,
          tenant_id: data.tenantId,
          deleted_at: null,
        },
        select: { id: true },
      }),
      this.prisma.extra_curricular_activities.findFirst({
        where: { id: data.activityId, tenant_id: data.tenantId },
        select: { id: true, max_members: true },
      }),
    ]);
    if (!student) throw new NotFoundException('Student not found');
    if (!activity) throw new NotFoundException('Activity not found');

    // R86-04: enforce max_members atomically — the year resolve, dup-check,
    // capacity recount and create/reactivate share one Serializable $transaction
    // so two concurrent last-slot enrollments can't both read count<max and
    // over-fill (the @@unique on activity/student/year doesn't bound the count).
    return this.prisma.$transaction(
      async (tx) => {
        let academicYearId = data.academicYearId;
        if (!academicYearId) {
          const currentYear = await tx.academic_years.findFirst({
            where: { tenant_id: data.tenantId, is_current: true },
            select: { id: true },
          });
          if (!currentYear) {
            throw new BadRequestException(
              'No current academic year found. Please specify academicYearId.',
            );
          }
          academicYearId = currentYear.id;
        }

        // Real unique key (activity/student/year), ANY status — a withdrawn row
        // for the year would P2002 create() → 500 without this reactivation.
        const existing = await tx.activity_participation.findFirst({
          where: {
            student_id: data.studentId,
            activity_id: data.activityId,
            academic_year_id: academicYearId,
            tenant_id: data.tenantId,
          },
        });
        if (existing?.status === 'active') {
          throw new BadRequestException(
            'Student already enrolled in this activity',
          );
        }

        await assertActivityHasCapacity(
          tx,
          data.activityId,
          data.tenantId,
          activity.max_members,
        );
        if (existing) {
          // Re-enroll a previously-withdrawn member.
          return tx.activity_participation.update({
            where: { id: existing.id },
            data: {
              status: 'active',
              role: data.role || 'member',
              joined_date: new Date(),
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
            joined_date: new Date(),
            tenant_id: data.tenantId,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async unenrollStudent(participationId: string, tenantId: string) {
    const participation = await this.prisma.activity_participation.findFirst({
      where: { id: participationId, tenant_id: tenantId },
    });

    if (!participation)
      throw new NotFoundException('Participation record not found');

    return this.prisma.activity_participation.update({
      where: { id: participationId },
      data: { status: 'inactive', left_date: new Date() },
    });
  }

  async updateParticipation(
    id: string,
    tenantId: string,
    data: Prisma.activity_participationUncheckedUpdateInput,
  ) {
    const participation = await this.prisma.activity_participation.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!participation)
      throw new NotFoundException('Participation record not found');
    // R86-04: a real revive (inactive→active) re-runs the capacity gate so PATCH can't over-fill.
    if (data.status === 'active' && participation.status !== 'active')
      return reviveParticipation(
        this.prisma,
        id,
        tenantId,
        participation.activity_id,
        data,
      );
    return this.prisma.activity_participation.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async findParticipation(
    tenantId: string,
    filters?: { activityId?: string; studentId?: string; status?: string },
  ) {
    const where: Prisma.activity_participationWhereInput = {
      tenant_id: tenantId,
    };

    if (filters?.activityId) where.activity_id = filters.activityId;
    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.status) where.status = filters.status;

    // PII clamp: project only student name/admission — never DOB/national_id/etc.
    return this.prisma.activity_participation.findMany({
      where,
      include: {
        students: { select: STUDENT_IDENTITY_SELECT },
        extra_curricular_activities: true,
      },
      orderBy: { joined_date: 'desc' },
      take: 100,
    });
  }

  async getStudentActivities(studentId: string, tenantId: string) {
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
