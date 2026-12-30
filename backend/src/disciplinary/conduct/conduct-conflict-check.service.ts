import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  resolveActorCapabilityOrganizationScope,
  scopeCoversOrganization,
} from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { DISCIPLINE_MANAGE_ROLES } from '../disciplinary-access';
import { RecordConflictCheckDto } from '../dto/conduct-conflict-check.dto';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';

const CONFLICT_CHECK_REUSED_MESSAGE =
  'intent_id was already used for another conflict check';

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/**
 * FR-009 / FR-013 / US-60.6: records a conflict-register check. The case, the
 * checked person and the school are resolved inside the caller's tenant; a
 * foreign or other-school case or person is 404 and never reveals existence.
 * A replay of the same intent returns the first recorded check.
 */
@Injectable()
export class ConductConflictCheckService {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    tenantId: string,
    actorId: string,
    dto: RecordConflictCheckDto,
  ): Promise<{ id: string; replayed: boolean }> {
    const incident = await this.prisma.behavior_incidents.findFirst({
      where: { id: dto.incident_id, tenant_id: tenantId, deleted_at: null },
      select: { id: true, student_id: true },
    });
    if (!incident) throw new NotFoundException('Case not found');
    const student = await this.prisma.students.findFirst({
      where: { id: incident.student_id, tenant_id: tenantId, deleted_at: null },
      select: { organization_id: true },
    });
    if (!student?.organization_id)
      throw new NotFoundException('Case not found');
    // AUTHFIELD-CONDUCT-002: the case's school must be one the caller manages
    // discipline in (ADR-006). The latest check clears or blocks an assignment,
    // so a check written on school-A authority must never govern a school-B case.
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      actorId,
      DISCIPLINE_MANAGE_ROLES,
    );
    if (!scopeCoversOrganization(scope, student.organization_id))
      throw new NotFoundException('Case not found');
    const person = await this.prisma.profiles.findFirst({
      where: {
        id: dto.person_user_id,
        tenant_id: tenantId,
        organization_id: student.organization_id,
        status: 'active',
      },
      select: { id: true },
    });
    if (!person) throw new NotFoundException('Person not found');

    const replay = await this.prisma.conduct_conflict_checks.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
      select: {
        id: true,
        behavior_incident_id: true,
        person_user_id: true,
        role: true,
        conflict_declared: true,
      },
    });
    if (replay) return this.replayOrRefuse(replay, dto);

    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.conduct_conflict_checks.create({
          data: {
            tenant_id: tenantId,
            organization_id: student.organization_id,
            behavior_incident_id: incident.id,
            person_user_id: person.id,
            role: dto.role,
            conflict_declared: dto.conflict_declared,
            intent_id: dto.intent_id,
            checked_by: actorId,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: actorId,
            action: 'conduct.conflict_check.recorded',
            resource_type: 'conduct_conflict_check',
            resource_id: created.id,
            school_id: student.organization_id,
            status: 'success',
          },
        });
        return created;
      });
      return { id: row.id, replayed: false };
    } catch (error) {
      if (isUniqueViolation(error)) {
        const raced = await this.prisma.conduct_conflict_checks.findFirst({
          where: { tenant_id: tenantId, intent_id: dto.intent_id },
          select: {
            id: true,
            behavior_incident_id: true,
            person_user_id: true,
            role: true,
            conflict_declared: true,
          },
        });
        if (raced) return this.replayOrRefuse(raced, dto);
      }
      throw error;
    }
  }

  private replayOrRefuse(
    existing: {
      id: string;
      behavior_incident_id: string;
      person_user_id: string;
      role: string;
      conflict_declared: boolean;
    },
    dto: RecordConflictCheckDto,
  ): { id: string; replayed: boolean } {
    const same =
      existing.behavior_incident_id === dto.incident_id &&
      existing.person_user_id === dto.person_user_id &&
      existing.role === dto.role &&
      existing.conflict_declared === dto.conflict_declared;
    if (!same) throw new ConflictException(CONFLICT_CHECK_REUSED_MESSAGE);
    return { id: existing.id, replayed: true };
  }
}
