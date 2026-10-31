import { NotFoundException } from '@nestjs/common';
import { type transport_incident_escalations } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { evaluateIncidentEscalation } from '../common/graph-transport-policy-helper';
import {
  auditTransport,
  resolveTripAccess,
  schoolScope,
} from './transport-access.helper';
import {
  TRANSPORT_SCHEMA,
  foreignIntent,
  intentConflict,
  isUniqueViolation,
  orConflict,
  refusalException,
  TransportContext,
} from './transport-core.helper';
import { runTransportOperation } from './transport-custody-events.helper';
import { EscalationInput } from './transport-incidents.helper';

/**
 * The escalation of an incident: by this intent id (which must belong to this
 * incident) or, failing that, the one that already exists for the incident.
 * An incident is escalated once; the table enforces it with a unique key.
 */
export function findEscalation(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  incidentId: string,
  intentId: string,
) {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const byIntent = await prisma.transport_incident_escalations.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        intent_id: intentId,
      },
    });
    if (byIntent && byIntent.incident_id !== incidentId) throw intentConflict();
    return (
      byIntent ??
      prisma.transport_incident_escalations.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          incident_id: incidentId,
        },
      })
    );
  });
}

/**
 * A named officer other than the recorder escalates, as a separate human act:
 * who, to which authority class, when and why are appended; the incident only
 * moves none -> escalated. The server makes no outbound call.
 */
export function escalateIncident(
  prisma: PrismaService,
  actor: TransportContext,
  incidentId: string,
  dto: EscalationInput,
) {
  return runTransportOperation(prisma, actor, 'incident', (ctx) =>
    requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
      const incident = await prisma.transport_incidents.findFirst({
        where: { id: incidentId, tenant_id: ctx.tenantId },
      });
      if (!incident) throw new NotFoundException('Incident not found');
      // An incident outside the actor's school must look exactly like one that
      // does not exist: the trip's 404 is re-spoken as the incident's.
      const access = await resolveTripAccess(
        prisma,
        ctx,
        incident.trip_id,
      ).catch((error: unknown) => {
        if (error instanceof NotFoundException) {
          throw new NotFoundException('Incident not found');
        }
        throw error;
      });
      if (incident.organization_id !== access.organizationId) {
        throw new NotFoundException('Incident not found');
      }
      const scope = schoolScope(ctx.tenantId, access.organizationId);
      const first = await findEscalation(
        prisma,
        ctx.tenantId,
        access.organizationId,
        incident.id,
        dto.intent_id,
      );
      const verdict = evaluateIncidentEscalation({
        actorUserId: ctx.userId,
        recordedBy: incident.recorded_by,
        actorIsOfficer: access.kind === 'officer',
        alreadyEscalated: first !== null,
      });
      if (verdict.outcome === 'refused') throw refusalException(verdict.reason);
      const view = (
        row: transport_incident_escalations,
        duplicate: boolean,
      ) => ({
        escalation: {
          id: row.id,
          incidentId: row.incident_id,
          authorityClass: row.authority_class,
          escalatedAt: row.escalated_at,
        },
        incident: { id: incident.id, escalationState: 'escalated' as const },
        outboundContact: verdict.outboundContact,
        duplicate,
      });
      // A replay of this intent is the same act only when its payload is the
      // same too. Another intent on an already-escalated incident is not a
      // replay: it just returns the one escalation the incident has.
      const replayed = (row: transport_incident_escalations) => {
        if (
          row.intent_id === dto.intent_id &&
          (row.authority_class !== dto.authority_class ||
            row.reason !== dto.reason)
        ) {
          throw intentConflict();
        }
        return view(row, true);
      };
      if (verdict.outcome === 'duplicate') return replayed(orConflict(first));
      try {
        const row = await prisma.$transaction(async (tx) => {
          const created = await tx.transport_incident_escalations.create({
            data: {
              ...scope,
              incident_id: incident.id,
              escalated_by: ctx.userId,
              authority_class: dto.authority_class,
              reason: dto.reason,
              intent_id: dto.intent_id,
            },
          });
          await tx.transport_incidents.updateMany({
            where: { id: incident.id, ...scope, escalation_state: 'none' },
            data: { escalation_state: 'escalated' },
          });
          await auditTransport(
            tx,
            ctx,
            'transport.incident.escalated',
            { type: 'transport_incident', id: incident.id },
            { authority_class: dto.authority_class },
          );
          return created;
        });
        return view(row, false);
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        // Another act - by this intent id or for this incident - won the race.
        const winner = await findEscalation(
          prisma,
          ctx.tenantId,
          access.organizationId,
          incident.id,
          dto.intent_id,
        );
        // No winner in this school: the intent id is held by another school.
        if (!winner) throw foreignIntent();
        return replayed(winner);
      }
    }),
  );
}
