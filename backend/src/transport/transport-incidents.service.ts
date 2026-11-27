import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  escalateIncident,
  listIncidents,
  recordIncident,
  type EscalationInput,
  type IncidentInput,
  type TransportContext,
} from './transport.helper';

export type { EscalationInput, IncidentInput } from './transport.helper';

/**
 * BPA-TRANSPORT incidents (FR-009/FR-010). Recording stores a REPORT with
 * minimum location and child data; escalation to the independent emergency
 * authority is a separate, human, separately authorized act. The logic lives
 * in transport.helper.ts; this service has no HTTP, mail, SMS or push
 * dependency, so it can never contact police or any external party.
 */
@Injectable()
export class TransportIncidentsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Record a report (idempotent per client id); outage keeps the manual process. */
  record(actor: TransportContext, dto: IncidentInput) {
    return recordIncident(this.prisma, actor, dto);
  }

  /** Cursor-paginated reports, minimum fields and no incident text. */
  list(
    actor: TransportContext,
    query: { limit?: number; after?: string } = {},
  ) {
    return listIncidents(this.prisma, actor, query);
  }

  /** A different named officer escalates; replay returns the first escalation. */
  escalate(actor: TransportContext, incidentId: string, dto: EscalationInput) {
    return escalateIncident(this.prisma, actor, incidentId, dto);
  }
}
