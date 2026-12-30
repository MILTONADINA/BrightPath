import { ConflictException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import type { CommunicationCapability } from '../../common/capabilities/communication.capabilities';
import { operationalSchoolWhere } from '../../common/operational-school-scope.helper';
import type {
  CommEmergencyIncidentResponseDto,
  CommEmergencyStepResponseDto,
} from '../dto/comm-emergency.dto';
import {
  EMERGENCY_CONCURRENT_STEP,
  EMERGENCY_INCIDENT_UNAVAILABLE,
  EMERGENCY_INTENT_REUSED,
  EMERGENCY_SCHOOL_UNAVAILABLE,
  deriveEmergencyState,
  emergencyDigest,
  emergencyTransitionViolation,
  type EmergencyStepKind,
  type EmergencyStepRow,
} from './comm-emergency-rules.helper';
import {
  isUniqueViolation,
  loadEmergencyIncident,
  toIncidentResponse,
  toStepResponse,
  violationException,
  type EmergencyIncidentRow,
} from './comm-emergency-incident.helper';

type Db = Pick<PrismaService, '$transaction'>;
type Tx = Pick<
  PrismaService,
  | 'comm_emergency_incidents'
  | 'comm_emergency_steps'
  | 'organizations'
  | 'audit_logs'
>;

const AUDIT_EVENT: Record<EmergencyStepKind, string> = {
  INITIATE: 'emergency.initiated',
  CONFIRM: 'emergency.confirmed',
  EXCEPTION: 'emergency.exception.recorded',
  ESCALATE: 'emergency.escalated',
  ACKNOWLEDGE: 'emergency.acknowledged',
  CANCEL: 'emergency.cancelled',
  CLOSE: 'emergency.closed',
};

export interface EmergencyScope {
  tenantId: string;
  organizationId: string;
  actorId: string;
  intentId: string;
}

export interface EmergencyInitiateRequest {
  authorityRef: string;
  purposeCode: string;
  templateKey: string | null;
  claims: string[];
  capability: CommunicationCapability;
}

export interface EmergencyStepRequest {
  kind: Exclude<EmergencyStepKind, 'INITIATE'>;
  /** null only for the recipient's own acknowledgement. */
  capability: CommunicationCapability | null;
  reason?: string | null;
  recipientIds?: string[];
  manualFallbackRef?: string | null;
  afterActionRef?: string | null;
  ackSource?: string | null;
  templateKey?: string | null;
}

/**
 * Creates the incident and its INITIATE step in one transaction. A repeated initiate
 * with the same intent by the same actor in the same school returns the same incident;
 * the same intent with a different body is refused.
 */
export async function initiateEmergencyIncident(
  prisma: Db,
  scope: EmergencyScope,
  req: EmergencyInitiateRequest,
): Promise<CommEmergencyIncidentResponseDto> {
  const digest = emergencyDigest([
    'INITIATE',
    scope.organizationId,
    req.authorityRef,
    req.purposeCode,
    req.templateKey,
    [...req.claims].sort(),
  ]);
  return guardRace(() =>
    prisma.$transaction(async (tx: Tx) => {
      const replay = await findReplay(tx, scope);
      if (replay) {
        if (replay.kind !== 'INITIATE' || replay.request_digest !== digest) {
          throw new ConflictException(EMERGENCY_INTENT_REUSED);
        }
        const found = await loadEmergencyIncident(
          tx,
          scope.tenantId,
          scope.organizationId,
          replay.incident_id,
        );
        if (!found) throw new NotFoundException(EMERGENCY_INCIDENT_UNAVAILABLE);
        return toIncidentResponse(found.incident);
      }
      const school = await tx.organizations.findFirst({
        where: operationalSchoolWhere(scope.tenantId, scope.organizationId),
        select: { id: true },
      });
      if (!school) throw new NotFoundException(EMERGENCY_SCHOOL_UNAVAILABLE);
      const incident = (await tx.comm_emergency_incidents.create({
        data: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          initiated_by: scope.actorId,
          authority_refs: [req.authorityRef],
          purpose_code: req.purposeCode,
          template_key: req.templateKey,
          state: 'initiated',
          confirmations: 0,
        },
      })) as EmergencyIncidentRow;
      const step = await tx.comm_emergency_steps.create({
        data: stepData(
          scope,
          incident.id,
          1,
          'INITIATE',
          req.capability,
          digest,
          {},
        ),
      });
      await audit(tx, scope, step.id, 'INITIATE', 1, 'initiated');
      return toIncidentResponse(incident);
    }),
  );
}

/** Appends one non-initiate step and updates the incident state in one transaction. */
export async function appendEmergencyStep(
  prisma: Db,
  scope: EmergencyScope,
  incidentId: string,
  req: EmergencyStepRequest,
): Promise<CommEmergencyStepResponseDto> {
  const digest = emergencyDigest([
    incidentId,
    req.kind,
    req.reason ?? null,
    [...(req.recipientIds ?? [])].sort(),
    req.manualFallbackRef ?? null,
    req.afterActionRef ?? null,
    req.templateKey ?? null,
  ]);
  return guardRace(() =>
    prisma.$transaction(async (tx: Tx) => {
      const replay = await findReplay(tx, scope);
      const found = await loadEmergencyIncident(
        tx,
        scope.tenantId,
        scope.organizationId,
        incidentId,
      );
      if (replay) {
        if (
          replay.incident_id !== incidentId ||
          replay.request_digest !== digest
        ) {
          throw new ConflictException(EMERGENCY_INTENT_REUSED);
        }
        return toStepResponse(replay, found?.incident.state ?? 'closed');
      }
      if (!found) throw new NotFoundException(EMERGENCY_INCIDENT_UNAVAILABLE);
      const violation = emergencyTransitionViolation(
        {
          kind: req.kind,
          actorId: scope.actorId,
          initiatedBy: found.incident.initiated_by,
          reason: req.reason,
          manualFallbackRef: req.manualFallbackRef,
          afterActionRef: req.afterActionRef,
          ackSource: req.ackSource,
        },
        found.steps,
      );
      if (violation) throw violationException(violation);
      const seq = found.steps.length + 1;
      const row = (await tx.comm_emergency_steps.create({
        data: stepData(
          scope,
          incidentId,
          seq,
          req.kind,
          req.capability,
          digest,
          req,
        ),
      })) as EmergencyStepRow;
      const state = deriveEmergencyState([...found.steps, row]);
      await tx.comm_emergency_incidents.updateMany({
        where: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          id: incidentId,
        },
        data: {
          state,
          ...(req.kind === 'CONFIRM'
            ? { confirmations: { increment: 1 } }
            : {}),
          ...(req.kind === 'EXCEPTION' ? { exception_reason: req.reason } : {}),
          ...(req.kind === 'CLOSE'
            ? { after_action_ref: req.afterActionRef, closed_at: new Date() }
            : {}),
          updated_at: new Date(),
        },
      });
      await audit(tx, scope, row.id, req.kind, seq, state);
      return toStepResponse(row, state);
    }),
  );
}

function findReplay(tx: Tx, scope: EmergencyScope) {
  return tx.comm_emergency_steps.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      actor_id: scope.actorId,
      intent_id: scope.intentId,
    },
  }) as Promise<(EmergencyStepRow & { request_digest: string }) | null>;
}

function stepData(
  scope: EmergencyScope,
  incidentId: string,
  seq: number,
  kind: EmergencyStepKind,
  capability: CommunicationCapability | null,
  digest: string,
  req: Partial<EmergencyStepRequest>,
) {
  return {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    incident_id: incidentId,
    seq,
    kind,
    actor_id: scope.actorId,
    capability,
    reason: req.reason ?? null,
    recipient_ids: req.recipientIds ?? [],
    manual_fallback_ref: req.manualFallbackRef ?? null,
    after_action_ref: req.afterActionRef ?? null,
    ack_source: kind === 'ACKNOWLEDGE' ? (req.ackSource ?? null) : null,
    template_key: req.templateKey ?? null,
    intent_id: scope.intentId,
    request_digest: digest,
  };
}

/** Ids, kind, sequence and state only: no reason text, recipients or content. */
function audit(
  tx: Tx,
  scope: EmergencyScope,
  stepId: string,
  kind: EmergencyStepKind,
  seq: number,
  state: string,
) {
  return tx.audit_logs.create({
    data: {
      tenant_id: scope.tenantId,
      user_id: scope.actorId,
      action: 'CREATE',
      resource_type: 'comm_emergency_step',
      resource_id: stepId,
      changes: { event: AUDIT_EVENT[kind], kind, seq, state },
      status: 'success',
    },
  });
}

async function guardRace<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new ConflictException(EMERGENCY_CONCURRENT_STEP);
    }
    throw err;
  }
}
