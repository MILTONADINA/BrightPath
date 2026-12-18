import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateDecisionSupportDto } from '../dto/conduct-decision-support.dto';
import { buildDecisionSupportProposal } from './conduct-no-automation.policy';
import { DecisionSupportBiasEvaluation } from './conduct-decision-support-bias.helper';
import { runConductGate } from './conduct-intake.helper';
import { loadIncidentInActorSchool } from './conduct-case-scope.helper';
import { DISCIPLINE_READ_ROLES } from '../disciplinary-access';

export interface DecisionSupportResult {
  kind: 'decision_support';
  decides: false;
  automatic: false;
  explanation: string;
  sourceFields: readonly string[];
  recommendedEffect: string | null;
  visibleTo: 'entitled_reviewers';
  biasEvaluation: DecisionSupportBiasEvaluation;
}

/**
 * FR-016: builds an explainable decision-support proposal for one incident. It
 * reads the incident only to confirm it exists in the caller's tenant and an
 * active school, persists nothing, and cannot apply an effect.
 */
@Injectable()
export class ConductDecisionSupportService {
  constructor(private readonly prisma: PrismaService) {}

  async propose(
    tenantId: string,
    actorId: string,
    incidentId: string,
    dto: CreateDecisionSupportDto,
  ): Promise<DecisionSupportResult> {
    await loadIncidentInActorSchool(
      this.prisma,
      tenantId,
      actorId,
      incidentId,
      DISCIPLINE_READ_ROLES,
    );
    return runConductGate(() =>
      buildDecisionSupportProposal({
        explanation: dto.explanation,
        sourceFields: dto.source_fields,
      }),
    );
  }
}
