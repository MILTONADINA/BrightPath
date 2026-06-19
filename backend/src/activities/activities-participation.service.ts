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
    // Tenant guard: Prisma bypasses RLS and the FK only needs the row to exist
    // in SOME tenant, so without this check a tenant-A caller could enroll a
    // tenant-B studentId against a tenant-B activityId — the row would be
    // stamped tenant_id=A but reference foreign rows, corrupting data and
    // later leaking tenant-B student PII through findParticipation's
    // include:{ students:true }. Confirm both referenced ids belong to the
    // caller's tenant (404 on miss) before the create, mirroring the sibling
    // assignStudentToHouse (R7) FK guard.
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

    // R86-04: enforce the configured max_members atomically. The dup-check, the
    // capacity recount and the create MUST share one $transaction, otherwise two
    // concurrent enrollments for the last slot both read count < max and both
    // insert — over-filling the activity (the @@unique on
    // (activity_id, student_id, academic_year_id) does NOT bound the count).
    // Serializable isolation forces one racing tx to abort, so the in-tx recount
    // is authoritative. Mirrors boarding-allocations.allocateBed (R7-24). The
    // dup-check stays first (preserving the prior early-out) and the academic
    // year is resolved between it and the capacity recount.
    return this.prisma.$transaction(
      async (tx) => {
        const existing = await tx.activity_participation.findFirst({
          where: {
            student_id: data.studentId,
            activity_id: data.activityId,
            tenant_id: data.tenantId,
            status: 'active',
          },
        });
        if (existing) {
          throw new BadRequestException(
            'Student already enrolled in this activity',
          );
        }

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

        await assertActivityHasCapacity(
          tx,
          data.activityId,
          data.tenantId,
          activity.max_members,
        );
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
    // R86-04: a real revive (inactive→active) re-runs the enroll-path capacity
    // gate so PATCH can't over-fill; role-only / no-op updates skip the recount.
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

    // PII clamp: the participation list renders only the student name/admission
    // — NEVER project date_of_birth / national_id / guardian_* / address.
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
