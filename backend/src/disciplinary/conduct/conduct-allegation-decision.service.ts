import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { RecordAllegationDecisionDto } from '../dto/conduct-allegation-decision.dto';
import { ConductGateError } from './conduct-errors';
import { assertConflictCleared } from './conduct-conflict-gate';
import { intakeRequestDigest, runConductGate } from './conduct-intake.helper';
import { assertConductCaseInActorSchool } from './conduct-case-scope.helper';
import { DISCIPLINE_MANAGE_ROLES } from '../disciplinary-access';
import { ConductPolicyVersionService } from './conduct-policy-version.service';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';

const ALLEGATION_DECISION_REUSED_MESSAGE =
  'intent_id was already used for another request';
const ALLEGATION_ALREADY_DECIDED_MESSAGE =
  'This allegation already has a decision for this hearing';
const HEARING_FINAL_MESSAGE = 'Hearing outcome has already been finalized';

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/**
 * FR-011 / US-60.4: records one reasoned decision per allegation of the hearing's
 * incident under the school's approved proof standard. Each decision is an
 * append-only row; a replay with the same intent returns the stored decision.
 */
@Injectable()
export class ConductAllegationDecisionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policies: ConductPolicyVersionService,
  ) {}

  async record(
    tenantId: string,
    actorId: string,
    hearingId: string,
    dto: RecordAllegationDecisionDto,
    now: Date = new Date(),
  ) {
    const hearing = await this.prisma.disciplinary_hearings.findFirst({
      where: { id: hearingId, tenant_id: tenantId },
      select: { incident_id: true, is_final: true },
    });
    if (!hearing) throw new NotFoundException('Hearing not found');
    if (hearing.is_final) throw new ConflictException(HEARING_FINAL_MESSAGE);
    const allegation = await this.prisma.conduct_allegations.findFirst({
      where: {
        id: dto.allegation_id,
        tenant_id: tenantId,
        behavior_incident_id: hearing.incident_id,
      },
      select: { id: true, organization_id: true },
    });
    if (!allegation) throw new NotFoundException('Allegation not found');
    // CONDUCT-SCOPE-allegation-decision: the case school must be the caller's.
    await assertConductCaseInActorSchool(
      this.prisma,
      tenantId,
      actorId,
      allegation.organization_id,
      DISCIPLINE_MANAGE_ROLES,
      'Hearing not found',
    );

    const digest = intakeRequestDigest({
      ...dto,
      hearing_id: hearingId,
      actor_id: actorId,
    });
    const replay =
      await this.prisma.conduct_hearing_allegation_decisions.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
    if (replay) {
      if (replay.request_digest !== digest) {
        throw new ConflictException(ALLEGATION_DECISION_REUSED_MESSAGE);
      }
      return { id: replay.id, replayed: true };
    }

    // FR-009 / FR-011 / US-60.4: the decision maker must hold a current, unconflicted
    // conflict-register check for this case; no check or a declared conflict refuses.
    await assertConflictCleared(
      this.prisma,
      tenantId,
      hearing.incident_id,
      actorId,
      'decision_maker',
    );

    const policy = await this.policies.activeForSchool(
      tenantId,
      allegation.organization_id,
      now,
    );
    const applied = runConductGate(() => {
      // FR-015: the proof standard is configured, never defaulted; none refuses.
      if (!policy || policy.proof_standard === null) {
        throw new ConductGateError(
          'POLICY_MISSING',
          'No approved proof standard is in force for this school',
        );
      }
      if (dto.reasons.trim() === '') {
        throw new ConductGateError(
          'REASONS_MISSING',
          'Each allegation decision needs reasons',
        );
      }
      if (dto.decision === 'substantiated' && !dto.proof_standard_met) {
        throw new ConductGateError(
          'PROOF_NOT_MET',
          'A substantiated decision needs the proof standard met',
        );
      }
      return { policyId: policy.id };
    });

    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.conduct_hearing_allegation_decisions.create({
          data: {
            tenant_id: tenantId,
            hearing_id: hearingId,
            allegation_id: allegation.id,
            intent_id: dto.intent_id,
            request_digest: digest,
            policy_version_id: applied.policyId,
            decision: dto.decision,
            reasons: dto.reasons,
            proof_standard_met: dto.proof_standard_met,
            dissent: dto.dissent ?? null,
            decided_by: actorId,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: actorId,
            action: 'conduct.allegation.decided',
            resource_type: 'conduct_hearing_allegation_decision',
            resource_id: row.id,
            school_id: allegation.organization_id,
            status: 'success',
          },
        });
        return { id: row.id, replayed: false };
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(ALLEGATION_ALREADY_DECIDED_MESSAGE);
      }
      throw error;
    }
  }
}
