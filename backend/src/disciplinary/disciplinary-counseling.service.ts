import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertStudentInSchoolScope } from '../counseling/counseling.helpers';
import { COUNSELING_ROLES } from '../counseling/counseling.access';
import { resolveCounselorStaffId } from './disciplinary-counseling-request.helper';
import {
  type DisciplineActor,
  auditDiscipline,
  resolveDisciplineScope,
  studentLeafWhere,
} from './disciplinary-sanction-update.helper';
import {
  CreateCounselingSessionDto,
  UpdateCounselingSessionDto,
} from './dto/disciplinary.dto';

const toDate = (v?: string) => (v ? new Date(v) : undefined);

/**
 * Legacy counseling sessions under the discipline routes. FR-020: every read
 * and write predicates tenant AND the school leaf (the session's student); a
 * foreign-school session is the same 404 as a missing one. Rows are built from
 * the validated DTO plus server-derived tenant and counselor, never passed
 * through, and each write carries an in-transaction audit row.
 */
@Injectable()
export class DisciplinaryCounselingService {
  constructor(private prisma: PrismaService) {}

  async createCounselingSession(
    actor: DisciplineActor,
    dto: CreateCounselingSessionDto,
  ) {
    const scope = await resolveDisciplineScope(
      this.prisma,
      actor,
      COUNSELING_ROLES,
    );
    await assertStudentInSchoolScope(
      this.prisma,
      actor.tenantId,
      dto.student_id,
      scope,
    );
    // counselor_id is an FK to staff.id (nullable), NOT the auth-user id.
    const counselorId = await resolveCounselorStaffId(
      this.prisma,
      actor.tenantId,
      actor.actorId,
    );
    return this.prisma.$transaction(async (tx) => {
      const session = await tx.counseling_sessions.create({
        data: {
          tenant_id: actor.tenantId,
          student_id: dto.student_id,
          counselor_id: counselorId,
          reason: dto.reason,
          session_date: new Date(dto.session_date),
          session_type: dto.session_type,
          notes: dto.notes,
          recommendations: dto.recommendations,
          status: dto.status,
        },
      });
      await auditDiscipline(
        tx,
        actor,
        'counseling.session.created',
        'counseling_session',
        session.id,
      );
      return session;
    });
  }

  async findCounselingSessions(
    actor: DisciplineActor,
    filters?: {
      studentId?: string;
      counselorId?: string;
      type?: string;
      fromDate?: Date;
      toDate?: Date;
    },
  ) {
    const scope = await resolveDisciplineScope(
      this.prisma,
      actor,
      COUNSELING_ROLES,
    );
    const where: Prisma.counseling_sessionsWhereInput = {
      tenant_id: actor.tenantId,
      students: studentLeafWhere(actor.tenantId, scope),
    };
    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.counselorId) where.counselor_id = filters.counselorId;
    if (filters?.type) where.session_type = filters.type;
    if (filters?.fromDate || filters?.toDate) {
      where.session_date = {};
      if (filters?.fromDate) where.session_date.gte = filters.fromDate;
      if (filters?.toDate) where.session_date.lte = filters.toDate;
    }
    return this.prisma.counseling_sessions.findMany({
      where,
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
      },
      orderBy: [{ session_date: 'desc' }, { id: 'desc' }],
      take: 100,
    });
  }

  async updateCounselingSession(
    id: string,
    actor: DisciplineActor,
    dto: UpdateCounselingSessionDto,
  ) {
    const scope = await resolveDisciplineScope(
      this.prisma,
      actor,
      COUNSELING_ROLES,
    );
    const where: Prisma.counseling_sessionsWhereInput = {
      id,
      tenant_id: actor.tenantId,
      students: studentLeafWhere(actor.tenantId, scope),
    };
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.counseling_sessions.updateMany({
        where,
        data: {
          session_type: dto.session_type,
          session_date: toDate(dto.session_date),
          notes: dto.notes,
          recommendations: dto.recommendations,
          reason: dto.reason,
          status: dto.status,
          updated_at: new Date(),
        },
      });
      if (count === 0)
        throw new NotFoundException('Counseling session not found');
      await auditDiscipline(
        tx,
        actor,
        'counseling.session.updated',
        'counseling_session',
        id,
      );
      return tx.counseling_sessions.findFirst({
        where: { id, tenant_id: actor.tenantId },
      });
    });
  }
}
