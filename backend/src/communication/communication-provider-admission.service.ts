import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type {
  MessagingChannel,
  OperationDenialReason,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import { admitMessagingChannel } from './communication-provider-operation.helper';
import {
  deniedOutcome,
  loadProviderAdmissionFacts,
  recordProviderAdmissionDenial,
  type ProviderAdapterIdentity,
  type ProviderAdmissionOutcome,
} from './communication-provider-admission.helper';

/** What a channel dispatcher asks just before its provider call. */
export interface MessagingProviderAdmissionRequest extends ProviderAdapterIdentity {
  tenantId: string | null | undefined;
  /** Leaf school the send belongs to; absent scope denies (deny by default). */
  organizationId: string | null | undefined;
  channel: MessagingChannel;
  actorId: string | null | undefined;
}

/**
 * FR-015 / US-75.5: provider-operation admission for messaging channels.
 *
 * This is an EXTRA layer below the existing per-channel send permission
 * (comm-send-permission.guard + comm-send-permission-channel.helper), which
 * stays in force: a send needs both. It loads the tenant school's current
 * provider_operation_decisions for the EXACT channel and asks the pure policy
 * for the verdict, so an SMS decision never admits WhatsApp, email or push
 * for the same provider, account or environment.
 *
 * Never throws: queue workers and route handlers receive a denial outcome
 * instead, and the message stays undelivered with that status. A denial (or
 * an unavailable decision store) records a sanitized audit fact with no
 * recipient or payload.
 */
@Injectable()
export class CommunicationProviderAdmissionService {
  private readonly logger = new Logger(
    CommunicationProviderAdmissionService.name,
  );

  constructor(private readonly prisma: PrismaService) {}

  async admit(
    request: MessagingProviderAdmissionRequest,
    now: Date = new Date(),
  ): Promise<ProviderAdmissionOutcome> {
    const { tenantId, organizationId } = request;
    if (!tenantId) {
      // No tenant: no decision can exist and audit_logs needs a tenant.
      this.logger.warn(
        `messaging admission denied: ${request.channel} without tenant scope`,
      );
      return deniedOutcome('scope_mismatch');
    }
    if (!organizationId) {
      return this.deny(request, tenantId, 'scope_mismatch');
    }
    try {
      const facts = await loadProviderAdmissionFacts(
        this.prisma,
        tenantId,
        organizationId,
        'MESSAGING',
        request.channel,
      );
      if (!facts) return this.deny(request, tenantId, 'scope_mismatch', true);
      const verdict = admitMessagingChannel(
        {
          tenantId,
          organizationId,
          channel: request.channel,
          provider: request.provider,
          accountRef: request.accountRef,
          environment: request.environment,
          country: facts.country,
        },
        facts.decisions,
        now,
      );
      if (verdict.outcome === 'allow') {
        return { admitted: true, decisionId: verdict.decisionId };
      }
      return this.deny(request, tenantId, verdict.reason);
    } catch {
      this.logger.error(
        `messaging admission store unavailable; ${request.channel} denied`,
      );
      return this.deny(request, tenantId, 'operation_not_admitted');
    }
  }

  private async deny(
    request: MessagingProviderAdmissionRequest,
    tenantId: string,
    reason: OperationDenialReason,
    foreignSchool = false,
  ): Promise<ProviderAdmissionOutcome> {
    try {
      await recordProviderAdmissionDenial(this.prisma, {
        tenantId,
        // A school outside the tenant is never written into the tenant's audit.
        organizationId: foreignSchool ? null : (request.organizationId ?? null),
        actorId: request.actorId ?? null,
        family: 'MESSAGING',
        operation: request.channel,
        reason,
      });
    } catch {
      this.logger.error('messaging admission denial audit write failed');
    }
    return deniedOutcome(reason);
  }
}
