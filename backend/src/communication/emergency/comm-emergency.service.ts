import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { CommunicationCapability } from '../../common/capabilities/communication.capabilities';
import {
  COMM_CAPABILITY_GRANTS,
  requireCommCapability,
  type CommCapabilityGrantSource,
} from '../outbox/comm-capability-grants';
import type {
  CommEmergencyAcknowledgeDto,
  CommEmergencyCancelDto,
  CommEmergencyCloseDto,
  CommEmergencyConfirmDto,
  CommEmergencyEscalateDto,
  CommEmergencyExceptionDto,
  CommEmergencyIncidentResponseDto,
  CommEmergencyInitiateDto,
  CommEmergencyStepResponseDto,
} from '../dto/comm-emergency.dto';
import {
  COMM_EMERGENCY_ADMISSION,
  requireEmergencyAdmission,
  type CommEmergencyAdmissionSource,
  type CommEmergencyOperation,
} from './comm-emergency-admission';
import {
  HUMAN_ACK_SOURCE,
  NO_INCIDENT_EVIDENCE,
  templateClaimViolation,
} from './comm-emergency-rules.helper';
import { violationException } from './comm-emergency-incident.helper';
import {
  appendEmergencyStep,
  initiateEmergencyIncident,
  type EmergencyScope,
  type EmergencyStepRequest,
} from './comm-emergency-step.helper';

type ScopedDto = { intent_id: string; organization_id: string };

/**
 * features/feature-09 FR-003 / US-09.3 (BP-COMMS-EMERGENCY-001). Each step is gated,
 * before any domain read, by (1) release admission of the operation, which no profile
 * grants (RELEASE.OPERATION.DISABLED), then (2) the step's own capability from the
 * deny-by-default grant source (COMM_CAPABILITY_NOT_GRANTED). Acknowledgement carries no
 * capability: it is the authenticated recipient's own act, accepted only from a named
 * recipient of an escalation. Ordinary send capability, message priority, role labels
 * and installed channels are never consulted.
 * OPEN (LB-07-SCHOOL-FACTS, LB-08): authority holders/alternates, templates, legal basis.
 */
@Injectable()
export class CommEmergencyService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
    @Inject(COMM_EMERGENCY_ADMISSION)
    private readonly admission: CommEmergencyAdmissionSource,
  ) {}

  async initiate(
    tenantId: string,
    actorId: string,
    dto: CommEmergencyInitiateDto,
  ): Promise<CommEmergencyIncidentResponseDto> {
    const capability = 'communication.emergency.initiate';
    const scope = toScope(tenantId, actorId, dto);
    await this.gate(scope, capability, capability);
    const claims = dto.claims ?? [];
    const violation = templateClaimViolation(
      dto.template_key ?? null,
      claims,
      NO_INCIDENT_EVIDENCE,
    );
    if (violation) throw violationException(violation);
    return initiateEmergencyIncident(this.prisma, scope, {
      authorityRef: dto.authority_ref,
      purposeCode: dto.purpose_code,
      templateKey: dto.template_key ?? null,
      claims,
      capability,
    });
  }

  confirm(t: string, actor: string, id: string, dto: CommEmergencyConfirmDto) {
    return this.step(t, actor, id, dto, 'communication.emergency.confirm', {
      kind: 'CONFIRM',
      capability: 'communication.emergency.confirm',
    });
  }

  recordException(
    t: string,
    actor: string,
    id: string,
    dto: CommEmergencyExceptionDto,
  ) {
    return this.step(t, actor, id, dto, 'communication.emergency.exception', {
      kind: 'EXCEPTION',
      capability: 'communication.emergency.exception',
      reason: dto.reason,
    });
  }

  async escalate(
    t: string,
    actor: string,
    id: string,
    dto: CommEmergencyEscalateDto,
  ): Promise<CommEmergencyStepResponseDto> {
    const capability = 'communication.emergency.escalate';
    const scope = toScope(t, actor, dto);
    await this.gate(scope, capability, capability);
    const violation = templateClaimViolation(
      dto.template_key ?? null,
      dto.claims ?? [],
      NO_INCIDENT_EVIDENCE,
    );
    if (violation) throw violationException(violation);
    return appendEmergencyStep(this.prisma, scope, id, {
      kind: 'ESCALATE',
      capability,
      recipientIds: dto.recipient_ids,
      manualFallbackRef: dto.manual_fallback_ref,
      templateKey: dto.template_key ?? null,
    });
  }

  acknowledge(
    t: string,
    actor: string,
    id: string,
    dto: CommEmergencyAcknowledgeDto,
  ) {
    return this.step(t, actor, id, dto, 'communication.emergency.acknowledge', {
      kind: 'ACKNOWLEDGE',
      capability: null,
      ackSource: HUMAN_ACK_SOURCE,
    });
  }

  cancel(t: string, actor: string, id: string, dto: CommEmergencyCancelDto) {
    return this.step(t, actor, id, dto, 'communication.emergency.cancel', {
      kind: 'CANCEL',
      capability: 'communication.emergency.cancel',
      reason: dto.reason,
    });
  }

  close(t: string, actor: string, id: string, dto: CommEmergencyCloseDto) {
    return this.step(t, actor, id, dto, 'communication.emergency.close', {
      kind: 'CLOSE',
      capability: 'communication.emergency.close',
      afterActionRef: dto.after_action_ref,
    });
  }

  private async step(
    tenantId: string,
    actorId: string,
    incidentId: string,
    dto: ScopedDto,
    operation: CommEmergencyOperation,
    req: EmergencyStepRequest,
  ): Promise<CommEmergencyStepResponseDto> {
    const scope = toScope(tenantId, actorId, dto);
    await this.gate(scope, operation, req.capability);
    return appendEmergencyStep(this.prisma, scope, incidentId, req);
  }

  private async gate(
    scope: EmergencyScope,
    operation: CommEmergencyOperation,
    capability: CommunicationCapability | null,
  ): Promise<void> {
    await requireEmergencyAdmission(this.admission, {
      tenantId: scope.tenantId,
      organizationId: scope.organizationId,
      operation,
    });
    if (capability) {
      await requireCommCapability(this.grants, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        actorId: scope.actorId,
        capability,
      });
    }
  }
}

function toScope(t: string, actorId: string, dto: ScopedDto): EmergencyScope {
  return {
    tenantId: t,
    organizationId: dto.organization_id,
    actorId,
    intentId: dto.intent_id,
  };
}
