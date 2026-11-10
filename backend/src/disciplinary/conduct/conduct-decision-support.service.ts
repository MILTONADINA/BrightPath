import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateDecisionSupportDto } from '../dto/conduct-decision-support.dto';
import { buildDecisionSupportProposal } from './conduct-no-automation.policy';
import { runConductGate } from './conduct-intake.helper';

export interface DecisionSupportResult {
  kind: 'decision_support';
  decides: false;
  automatic: false;
  explanation: string;
  sourceFields: readonly string[];
  recommendedEffect: string | null;
  visibleTo: 'entitled_reviewers';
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
    incidentId: string,
    dto: CreateDecisionSupportDto,
  ): Promise<DecisionSupportResult> {
    await this.incidentSchool(tenantId, incidentId);
    return runConductGate(() =>
      buildDecisionSupportProposal({
        explanation: dto.explanation,
        sourceFields: dto.source_fields,
      }),
    );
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
}
