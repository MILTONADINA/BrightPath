import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { CounselingLegacyAccessService } from '../counseling/counseling-legacy-access.service';
import {
  assertCounselingStudentInScope,
  counselingSessionScopeWhere,
} from '../counseling/counseling-organization-scope.helper';
import {
  type DisciplineActor,
  auditDiscipline,
} from './disciplinary-sanction-update.helper';
import {
  CreateCounselingSessionDto,
  UpdateCounselingSessionDto,
} from './dto/disciplinary.dto';

const toDate = (v?: string) => (v ? new Date(v) : undefined);

/**
 * Legacy counseling sessions under the discipline routes. Feature 10 FR-007:
 * authorized exactly as the counseling module's own session routes. The school
 * scope is the set of schools where CounselingCapabilityGuard found the
 * declared capability (never a role list), and the assignment predicate is the
 * caller's own counselor staff row (CounselingLegacyAccessService): a session
 * is created assigned to the caller, and only the caller's own sessions are
 * listed or updated. Every read and write predicates tenant AND the school
 * leaf (the session's student); a foreign-school or foreign-counselor session
 * is the same 404 as a missing one. Rows are built from the validated DTO plus
 * server-derived tenant and counselor, and each write carries an
 * in-transaction audit row.
 */
@Injectable()
export class DisciplinaryCounselingService {
  constructor(
    private prisma: PrismaService,
    private access: CounselingLegacyAccessService,
  ) {}

  async createCounselingSession(
    actor: DisciplineActor,
    actorScope: ActorOrganizationScope | undefined,
    dto: CreateCounselingSessionDto,
  ) {
    // counselor_id is an FK to staff.id: the caller's own live staff row.
    const counselorId = await this.access.ownCounselor(
      actor.tenantId,
      actor.actorId,
    );
    await assertCounselingStudentInScope(
      this.prisma,
      actor.tenantId,
      dto.student_id,
      actorScope,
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
    actorScope: ActorOrganizationScope | undefined,
    filters?: {
      studentId?: string;
      counselorId?: string;
      type?: string;
      fromDate?: Date;
      toDate?: Date;
    },
  ) {
    // A counselorId naming anyone but the caller is refused (403).
    const counselorId = await this.access.ownCounselor(
      actor.tenantId,
      actor.actorId,
      filters?.counselorId,
    );
    const where: Prisma.counseling_sessionsWhereInput = {
      ...counselingSessionScopeWhere(actor.tenantId, actorScope),
      counselor_id: counselorId,
    };
    if (filters?.studentId) where.student_id = filters.studentId;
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
    actorScope: ActorOrganizationScope | undefined,
    dto: UpdateCounselingSessionDto,
  ) {
    // Not the caller's own session in a school of the scope: audited 404.
    await this.access.requireOwnSession(
      actor.tenantId,
      actorScope,
      actor.actorId,
      id,
    );
    const counselorId = await this.access.ownCounselor(
      actor.tenantId,
      actor.actorId,
    );
    const where: Prisma.counseling_sessionsWhereInput = {
      ...counselingSessionScopeWhere(actor.tenantId, actorScope),
      id,
      counselor_id: counselorId,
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
