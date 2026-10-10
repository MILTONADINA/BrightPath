import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  escalateIncident,
  listIncidents,
  recordIncident,
  type EscalationInput,
  type IncidentInput,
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
  record(userId: string, dto: IncidentInput) {
    return recordIncident(this.prisma, userId, dto);
  }

  /** Cursor-paginated reports, minimum fields and no incident text. */
  list(userId: string, query: { limit?: number; after?: string } = {}) {
    return listIncidents(this.prisma, userId, query);
  }

  /** A different named officer escalates; replay returns the first escalation. */
  escalate(userId: string, incidentId: string, dto: EscalationInput) {
    return escalateIncident(this.prisma, userId, incidentId, dto);
  }
}
