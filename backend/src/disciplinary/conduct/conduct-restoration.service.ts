import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { RecordRestorationDto } from '../dto/conduct-restoration.dto';
import { intakeRequestDigest, runConductGate } from './conduct-intake.helper';
import { assertConductCaseInActorSchool } from './conduct-case-scope.helper';
import {
  DISCIPLINE_MANAGE_ROLES,
  DISCIPLINE_READ_ROLES,
} from '../disciplinary-access';
import { ConductGateError } from './conduct-errors';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';

const RESTORATION_REUSED_MESSAGE =
  'intent_id was already used for another request';
const RESTORATION_RECORDED_MESSAGE =
  'This overturned decision already has a recorded restoration';

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/**
 * FR-013 / US-60.6: a separately authorized forward action records what was
 * restored after an overturned appeal decision. One restoration per decision;
 * the write is append-only and audited in the same transaction. The finding,
 * hearing, sanction and academic or financial rows are never touched.
 */
@Injectable()
export class ConductRestorationService {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    tenantId: string,
    actorId: string,
    appealId: string,
    dto: RecordRestorationDto,
  ) {
    const appeal = await this.prisma.conduct_appeals.findFirst({
      where: { id: appealId, tenant_id: tenantId },
      select: { id: true, organization_id: true, behavior_incident_id: true },
    });
    if (!appeal) throw new NotFoundException('Appeal not found');
    // CONDUCT-SCOPE-restoration: only a restoration in the caller's school.
    await assertConductCaseInActorSchool(
      this.prisma,
      tenantId,
      actorId,
      appeal.organization_id,
      DISCIPLINE_MANAGE_ROLES,
      'Appeal not found',
    );

    const digest = intakeRequestDigest({
      ...dto,
      appeal_id: appealId,
      actor_id: actorId,
    });
    const replay = await this.prisma.conduct_restorations.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (replay.request_digest !== digest) {
        throw new ConflictException(RESTORATION_REUSED_MESSAGE);
      }
      return { id: replay.id, appeal_id: appealId, replayed: true };
    }

    const decision = await this.prisma.conduct_appeal_decisions.findFirst({
      where: { tenant_id: tenantId, appeal_id: appealId },
      select: { id: true, outcome: true },
    });
    // FR-013: only an overturn is restored. An upheld or undecided appeal has
    // nothing to restore, so the write is refused before any effect.
    const decisionId = runConductGate(() => {
      if (!decision || decision.outcome !== 'overturned') {
        throw new ConductGateError(
          'RESTORATION_NOT_OVERTURNED',
          'Only an overturned appeal decision can be restored',
        );
      }
      return decision.id;
    });

    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.conduct_restorations.create({
          data: {
            tenant_id: tenantId,
            organization_id: appeal.organization_id,
            behavior_incident_id: appeal.behavior_incident_id,
            appeal_id: appeal.id,
            appeal_decision_id: decisionId,
            intent_id: dto.intent_id,
            request_digest: digest,
            reasons: dto.reasons,
            recorded_by: actorId,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: actorId,
            action: 'conduct.restoration.recorded',
            resource_type: 'conduct_appeal',
            resource_id: appeal.id,
            school_id: appeal.organization_id,
            status: 'success',
          },
        });
        return created;
      });
      return { id: row.id, appeal_id: appealId, replayed: false };
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(RESTORATION_RECORDED_MESSAGE);
      }
      throw error;
    }
  }

  /**
   * The learner-facing state after an appeal: the decision, and whether the
   * overturn has been restored. A decided overturn without a restoration is
   * reported as pending, never as restored.
   */
  async status(tenantId: string, actorId: string, appealId: string) {
    const appeal = await this.prisma.conduct_appeals.findFirst({
      where: { id: appealId, tenant_id: tenantId },
      select: { id: true, organization_id: true },
    });
    if (!appeal) throw new NotFoundException('Appeal not found');
    await assertConductCaseInActorSchool(
      this.prisma,
      tenantId,
      actorId,
      appeal.organization_id,
      DISCIPLINE_READ_ROLES,
      'Appeal not found',
    );
    const decision = await this.prisma.conduct_appeal_decisions.findFirst({
      where: { tenant_id: tenantId, appeal_id: appealId },
      select: { id: true, outcome: true, decided_at: true },
    });
    const restoration = await this.prisma.conduct_restorations.findFirst({
      where: { tenant_id: tenantId, appeal_id: appealId },
      select: { id: true, recorded_at: true },
    });
    return {
      appeal_id: appealId,
      decision: decision
        ? {
            id: decision.id,
            outcome: decision.outcome,
            decided_at: decision.decided_at.toISOString(),
          }
        : null,
      restoration: restoration
        ? {
            id: restoration.id,
            recorded_at: restoration.recorded_at.toISOString(),
          }
        : null,
      restoration_pending:
        decision?.outcome === 'overturned' && restoration === null,
    };
  }
}
