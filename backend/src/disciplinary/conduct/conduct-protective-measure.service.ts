import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateProtectiveMeasureDto } from '../dto/conduct-protective-measure.dto';
import { assertSafetyAuthority } from './conduct-safety-authority.helper';
import { intakeRequestDigest, runConductGate } from './conduct-intake.helper';
import { assertConductCaseInActorSchool } from './conduct-case-scope.helper';
import { DISCIPLINE_READ_ROLES } from '../disciplinary-access';
import { assertProtectiveMeasure } from './conduct-protective-measure.policy';
import {
  MeasureRow,
  ProtectiveMeasureView,
  toMeasureView as toView,
} from './conduct-protective-measure-view.helper';
import {
  listMeasureEscalations,
  withReviewState,
} from './conduct-measure-review.helper';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';

export type { ProtectiveMeasureView } from './conduct-protective-measure-view.helper';

const MEASURE_REUSED_MESSAGE = 'intent_id was already used for another request';
const MAX_MEASURE_PAGE = 100;

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/**
 * FR-002 / US-60.2: records an emergency protective measure as its own
 * append-only record. It is never written to a finding or a sanction. The
 * incident and student are predicated on the caller's tenant; the school leaf
 * is derived from the student row.
 */
@Injectable()
export class ConductProtectiveMeasureService {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    tenantId: string,
    actorId: string,
    incidentId: string,
    dto: CreateProtectiveMeasureDto,
    now: Date = new Date(),
  ): Promise<ProtectiveMeasureView & { replayed: boolean }> {
    const student = await this.incidentSchool(tenantId, incidentId);
    // FR-002: the authority is derived from the actor and must hold the safety
    // capability for this learner's school (403 without it, 404 cross-school).
    const safetyAuthorityId = await assertSafetyAuthority(
      this.prisma,
      tenantId,
      actorId,
      student.organization_id,
    );
    const digest = intakeRequestDigest({
      ...dto,
      incident_id: incidentId,
      actor_id: actorId,
    });
    const replay = await this.findReplay(tenantId, dto.intent_id, digest);
    if (replay) return { ...toView(replay, now), replayed: true };

    // Refuse an out-of-policy window before any write (coded 422).
    runConductGate(() =>
      assertProtectiveMeasure({
        id: dto.intent_id,
        action: dto.action,
        safetyAuthorityId,
        createdAt: now.toISOString(),
        expiresAt: dto.expires_at,
        reviewBy: dto.review_by,
      }),
    );

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const row = await tx.conduct_protective_measures.create({
          data: {
            tenant_id: tenantId,
            organization_id: student.organization_id,
            student_id: student.id,
            behavior_incident_id: incidentId,
            intent_id: dto.intent_id,
            request_digest: digest,
            action: dto.action,
            safety_authority_id: safetyAuthorityId,
            reason_code: dto.reason_code,
            created_by: actorId,
            created_at: now,
            review_by: new Date(dto.review_by),
            expires_at: new Date(dto.expires_at),
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: actorId,
            action: 'conduct.protective_measure.recorded',
            resource_type: 'conduct_protective_measure',
            resource_id: row.id,
            school_id: student.organization_id,
            status: 'success',
          },
        });
        return row;
      });
      return { ...toView(created, now), replayed: false };
    } catch (error) {
      // A concurrent replay with the same intent wins the unique key: return it.
      if (isUniqueViolation(error)) {
        const winner = await this.findReplay(tenantId, dto.intent_id, digest);
        if (winner) return { ...toView(winner, now), replayed: true };
        throw new ConflictException(MEASURE_REUSED_MESSAGE);
      }
      throw error;
    }
  }

  /** Measures on one incident, newest first, capped at 100. */
  async listForIncident(
    tenantId: string,
    actorId: string,
    incidentId: string,
    limit: number,
    now: Date = new Date(),
  ): Promise<ProtectiveMeasureView[]> {
    const school = await this.incidentSchool(tenantId, incidentId);
    // CONDUCT-SCOPE-protective-measure: reads need the caller's school too.
    const org = await assertConductCaseInActorSchool(
      this.prisma,
      tenantId,
      actorId,
      school.organization_id,
      DISCIPLINE_READ_ROLES,
      'Incident not found',
    );
    const rows = await this.prisma.conduct_protective_measures.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: org,
        behavior_incident_id: incidentId,
      },
      orderBy: { created_at: 'desc' },
      take: Math.min(Math.max(limit, 1), MAX_MEASURE_PAGE),
    });
    // FR-002: the current window and state come from the latest review.
    return withReviewState(this.prisma, tenantId, org, rows, now);
  }

  /** Overdue or expired, not-ended measures in the actor's safety schools. */
  async escalations(
    tenantId: string,
    actorId: string,
    now: Date = new Date(),
  ): Promise<ProtectiveMeasureView[]> {
    return listMeasureEscalations(this.prisma, tenantId, actorId, now);
  }

  /** Tenant- and deletion-scoped incident and student; denies otherwise. */
  private async incidentSchool(
    tenantId: string,
    incidentId: string,
  ): Promise<{ id: string; organization_id: string }> {
    const incident = await this.prisma.behavior_incidents.findFirst({
      where: { id: incidentId, tenant_id: tenantId, deleted_at: null },
      select: { student_id: true },
    });
    if (!incident) throw new NotFoundException('Incident not found');
    const student = await this.prisma.students.findFirst({
      where: { id: incident.student_id, tenant_id: tenantId, deleted_at: null },
      select: { id: true, organization_id: true },
    });
    if (!student) throw new NotFoundException('Incident not found');
    return student;
  }

  private async findReplay(
    tenantId: string,
    intentId: string,
    digest: string,
  ): Promise<MeasureRow | null> {
    const row = await this.prisma.conduct_protective_measures.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
    if (!row) return null;
    if (row.request_digest !== digest) {
      throw new ConflictException(MEASURE_REUSED_MESSAGE);
    }
    return row;
  }
}
