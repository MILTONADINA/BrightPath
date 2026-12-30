import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AssignInvestigatorDto } from '../dto/conduct-investigation.dto';
import { assertConductCaseInActorSchool } from './conduct-case-scope.helper';
import { DISCIPLINE_MANAGE_ROLES } from '../disciplinary-access';
import { assertConflictCleared } from './conduct-conflict-gate';
import { assertInvestigationPreconditions } from './conduct-investigation-gate';
import { intakeRequestDigest } from './conduct-intake.helper';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';

const INVESTIGATOR_REUSED_MESSAGE =
  'intent_id was already used for another investigator assignment';

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/**
 * FR-009 / FR-020: assigns an investigator to a conduct case. The case and the
 * investigator are resolved inside the caller's tenant and the case school; a
 * foreign or other-school case or person is 404. The investigator must hold a
 * clear latest 'investigator' conflict check (no check or a declared conflict is
 * refused) before the assignment row and its audit row are written together.
 * Triage must precede the assignment and the active policy version is bound to
 * it (conduct-investigation-gate.ts).
 */
@Injectable()
export class ConductInvestigationService {
  constructor(private readonly prisma: PrismaService) {}

  async assign(
    tenantId: string,
    actorId: string,
    incidentId: string,
    dto: AssignInvestigatorDto,
    now: Date = new Date(),
  ): Promise<{ id: string; replayed: boolean }> {
    const incident = await this.prisma.behavior_incidents.findFirst({
      where: { id: incidentId, tenant_id: tenantId, deleted_at: null },
      select: { id: true, student_id: true },
    });
    if (!incident) throw new NotFoundException('Case not found');
    const student = await this.prisma.students.findFirst({
      where: { id: incident.student_id, tenant_id: tenantId, deleted_at: null },
      select: { organization_id: true },
    });
    // CONDUCT-SCOPE-assign: the case school must be one the caller manages.
    const organizationId = await assertConductCaseInActorSchool(
      this.prisma,
      tenantId,
      actorId,
      student?.organization_id,
      DISCIPLINE_MANAGE_ROLES,
      'Case not found',
    );
    const investigator = await this.prisma.profiles.findFirst({
      where: {
        id: dto.investigator_user_id,
        tenant_id: tenantId,
        organization_id: organizationId,
        status: 'active',
      },
      select: { id: true },
    });
    if (!investigator) throw new NotFoundException('Person not found');

    const digest = intakeRequestDigest({
      ...dto,
      incident_id: incidentId,
      actor_id: actorId,
    });
    const replay = await this.prisma.conduct_investigations.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
      select: { id: true, request_digest: true },
    });
    if (replay) return this.replayOrRefuse(replay, digest);

    // FR-009 / US-60.1: triage precedes investigation, and the assignment binds
    // the policy version active for the case school (both before any write).
    const { policyVersionId } = await assertInvestigationPreconditions(
      this.prisma,
      tenantId,
      organizationId,
      incident.id,
      now,
    );
    // FR-009: an investigator needs a current, unconflicted conflict check.
    await assertConflictCleared(
      this.prisma,
      tenantId,
      incident.id,
      investigator.id,
      'investigator',
    );

    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.conduct_investigations.create({
          data: {
            tenant_id: tenantId,
            organization_id: organizationId,
            behavior_incident_id: incident.id,
            investigator_user_id: investigator.id,
            intent_id: dto.intent_id,
            request_digest: digest,
            assigned_by: actorId,
            assigned_at: now,
            policy_version_id: policyVersionId,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: actorId,
            action: 'conduct.investigator.assigned',
            resource_type: 'conduct_investigation',
            resource_id: created.id,
            school_id: organizationId,
            status: 'success',
          },
        });
        return created;
      });
      return { id: row.id, replayed: false };
    } catch (error) {
      if (isUniqueViolation(error)) {
        const raced = await this.prisma.conduct_investigations.findFirst({
          where: { tenant_id: tenantId, intent_id: dto.intent_id },
          select: { id: true, request_digest: true },
        });
        if (raced) return this.replayOrRefuse(raced, digest);
      }
      throw error;
    }
  }

  private replayOrRefuse(
    existing: { id: string; request_digest: string },
    digest: string,
  ): { id: string; replayed: boolean } {
    if (existing.request_digest !== digest) {
      throw new ConflictException(INVESTIGATOR_REUSED_MESSAGE);
    }
    return { id: existing.id, replayed: true };
  }
}
