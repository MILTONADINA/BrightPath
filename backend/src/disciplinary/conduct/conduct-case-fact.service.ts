import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateCaseFactDto,
  CASE_FACT_KINDS,
} from '../dto/conduct-case-fact.dto';
import { intakeRequestDigest } from './conduct-intake.helper';

export const FACT_REUSED_MESSAGE =
  'intent_id was already used for another request';
export const FACT_VERSION_RACE_MESSAGE =
  'A fact of this kind was recorded concurrently; retry the request';
export const MAX_FACT_PAGE = 100;

export interface CaseFactResult {
  fact_id: string;
  fact_kind: string;
  fact_version: number;
  replayed: boolean;
}

type FactRow = {
  id: string;
  fact_kind: string;
  fact_version: number;
  request_digest: string;
};

function present(row: FactRow, replayed: boolean): CaseFactResult {
  return {
    fact_id: row.id,
    fact_kind: row.fact_kind,
    fact_version: row.fact_version,
    replayed,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/**
 * FR-003: records one independent, versioned case fact against an incident.
 * The incident and its student are predicated on the caller's tenant and the
 * school leaf is derived from the student row. Facts are never written to
 * behavior_incidents.status: each kind keeps its own version sequence.
 */
@Injectable()
export class ConductCaseFactService {
  constructor(private readonly prisma: PrismaService) {}

  async recordFact(
    tenantId: string,
    actorId: string,
    incidentId: string,
    dto: CreateCaseFactDto,
  ): Promise<CaseFactResult> {
    const student = await this.incidentSchool(tenantId, incidentId);
    const digest = intakeRequestDigest({
      ...dto,
      incident_id: incidentId,
      actor_id: actorId,
    });
    const replay = await this.findReplay(tenantId, dto.intent_id, digest);
    if (replay) return present(replay, true);

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const last = await tx.conduct_case_facts.findFirst({
          where: {
            tenant_id: tenantId,
            incident_id: incidentId,
            fact_kind: dto.fact_kind,
          },
          orderBy: { fact_version: 'desc' },
          select: { fact_version: true },
        });
        const fact = await tx.conduct_case_facts.create({
          data: {
            tenant_id: tenantId,
            incident_id: incidentId,
            intent_id: dto.intent_id,
            request_digest: digest,
            fact_kind: dto.fact_kind,
            fact_version: (last?.fact_version ?? 0) + 1,
            reason_code: dto.reason_code,
            authority_actor: actorId,
            recorded_by: actorId,
          },
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: tenantId,
            user_id: actorId,
            action: 'conduct.case_fact.recorded',
            resource_type: 'conduct_case_fact',
            resource_id: fact.id,
            school_id: student.organization_id,
            status: 'success',
          },
        });
        return fact;
      });
      return present(created, false);
    } catch (error) {
      // A concurrent replay with the same intent wins the unique key: return it.
      if (isUniqueViolation(error)) {
        const winner = await this.findReplay(tenantId, dto.intent_id, digest);
        if (winner) return present(winner, true);
        throw new ConflictException(FACT_VERSION_RACE_MESSAGE);
      }
      throw error;
    }
  }

  /** Lists one incident's facts of a kind, newest version first, max 100. */
  async listFacts(
    tenantId: string,
    incidentId: string,
    factKind: (typeof CASE_FACT_KINDS)[number],
    limit: number,
  ) {
    await this.incidentSchool(tenantId, incidentId);
    return this.prisma.conduct_case_facts.findMany({
      where: {
        tenant_id: tenantId,
        incident_id: incidentId,
        fact_kind: factKind,
      },
      orderBy: { fact_version: 'desc' },
      take: Math.min(Math.max(limit, 1), MAX_FACT_PAGE),
      select: {
        id: true,
        fact_kind: true,
        fact_version: true,
        reason_code: true,
        authority_actor: true,
        created_at: true,
      },
    });
  }

  /** Tenant- and deletion-scoped incident and student; denies otherwise. */
  private async incidentSchool(
    tenantId: string,
    incidentId: string,
  ): Promise<{ organization_id: string }> {
    const incident = await this.prisma.behavior_incidents.findFirst({
      where: { id: incidentId, tenant_id: tenantId, deleted_at: null },
      select: { student_id: true },
    });
    if (!incident) throw new NotFoundException('Incident not found');
    const student = await this.prisma.students.findFirst({
      where: { id: incident.student_id, tenant_id: tenantId, deleted_at: null },
      select: { organization_id: true },
    });
    if (!student) throw new NotFoundException('Incident not found');
    return student;
  }

  private async findReplay(
    tenantId: string,
    intentId: string,
    digest: string,
  ): Promise<FactRow | null> {
    const row = await this.prisma.conduct_case_facts.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
      select: {
        id: true,
        fact_kind: true,
        fact_version: true,
        request_digest: true,
      },
    });
    if (!row) return null;
    if (row.request_digest !== digest) {
      throw new ConflictException(FACT_REUSED_MESSAGE);
    }
    return row;
  }
}
