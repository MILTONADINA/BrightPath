import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { syncRecipientOperation } from '../outbox/comm-recipient-operation-sync.helper';
import { parseProviderCost } from '../cross-cutting/comm-channel-cost.helper';
import type { CommProviderCallbackOutcome } from '../dto/comm-provider-callback.dto';
import type { VerifiedProviderStatus } from './comm-provider-status-verifier';
import {
  decideProviderStatus,
  RESOLVED_BY_STATUS,
  type StatusDecision,
} from './comm-provider-status-rules.helper';

/**
 * features/feature-09 FR-013. Applies one verified provider status in one transaction:
 * the replay record, the compare-and-set transition, the acceptance evidence and the
 * audit row commit together or not at all.
 *
 * Scope: the callback carries no BrightPath principal, so the operation is located by
 * the closed provider-ingress key (provider, provider account, provider reference or
 * echoed effect id) and its tenant and school are then taken from that row; every
 * write predicates both. Replay: (provider, account, event_ref) is unique, so a second
 * delivery of one event rolls back and reads as 'replayed'.
 */

export const STATUS_UNMATCHED = 'OPERATION_NOT_MATCHED';
export const STATUS_AMBIGUOUS = 'OPERATION_MATCH_AMBIGUOUS';
export const STATUS_REFERENCE_MISMATCH = 'PROVIDER_REFERENCE_MISMATCH';

export class ProviderStatusCasLost extends Error {
  constructor() {
    super('COMM_PROVIDER_STATUS_CONFLICT');
  }
}

type ApplyClient = Pick<PrismaService, '$transaction'>;

interface MatchedRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  channel: string;
  state: string;
  generation: number;
  delivery_state: string | null;
  provider_reference: string | null;
  reserved_segments: number;
  cost_minor: Prisma.Decimal | null;
  recipient_operation_id?: string | null;
}

function lookupWhere(
  status: VerifiedProviderStatus,
): Prisma.comm_outboxWhereInput | null {
  const refs: Prisma.comm_outboxWhereInput[] = [];
  if (status.providerReference) {
    refs.push({ provider_reference: status.providerReference });
  }
  if (status.clientReference) refs.push({ effect_id: status.clientReference });
  if (refs.length === 0) return null;
  return {
    provider: status.provider,
    provider_account_ref: status.accountRef,
    OR: refs,
  };
}

function decide(
  rows: MatchedRow[],
  status: VerifiedProviderStatus,
  supportsDeliveryReports: boolean,
): StatusDecision {
  if (rows.length === 0) return { kind: 'record', reason: STATUS_UNMATCHED };
  if (rows.length > 1) return { kind: 'record', reason: STATUS_AMBIGUOUS };
  const row = rows[0];
  if (
    row.provider_reference &&
    status.providerReference &&
    row.provider_reference !== status.providerReference
  ) {
    return { kind: 'record', reason: STATUS_REFERENCE_MISMATCH };
  }
  return decideProviderStatus(
    row,
    status.status,
    supportsDeliveryReports,
    status.providerReference,
  );
}

export async function applyVerifiedProviderStatus(
  prisma: ApplyClient,
  status: VerifiedProviderStatus,
  supportsDeliveryReports: boolean,
  now: Date,
): Promise<CommProviderCallbackOutcome> {
  return prisma.$transaction(async (tx) => {
    const where = lookupWhere(status);
    const rows: MatchedRow[] = where
      ? await tx.comm_outbox.findMany({
          where,
          select: {
            id: true,
            tenant_id: true,
            organization_id: true,
            channel: true,
            state: true,
            generation: true,
            delivery_state: true,
            provider_reference: true,
            reserved_segments: true,
            cost_minor: true,
            recipient_operation_id: true,
          },
          take: 2,
        })
      : [];
    const decision = decide(rows, status, supportsDeliveryReports);
    const row = rows.length === 1 ? rows[0] : null;

    await tx.comm_provider_status_events.create({
      data: {
        tenant_id: row?.tenant_id ?? null,
        organization_id: row?.organization_id ?? null,
        outbox_id: row?.id ?? null,
        provider: status.provider,
        provider_account_ref: status.accountRef,
        event_ref: status.eventRef,
        status: status.status,
        outcome: decision.kind === 'apply' ? 'applied' : 'recorded',
        reason:
          decision.kind === 'record' ? decision.reason : RESOLVED_BY_STATUS,
        occurred_at: status.occurredAt,
        received_at: now,
      },
    });
    if (decision.kind === 'record' || !row) return 'recorded';

    const providerReference =
      row.provider_reference ?? status.providerReference;
    const cost =
      row.cost_minor === null ? parseProviderCost(status.cost) : null;
    const moved = await tx.comm_outbox.updateMany({
      where: {
        id: row.id,
        tenant_id: row.tenant_id,
        organization_id: row.organization_id,
        state: row.state,
        generation: row.generation,
      },
      data: {
        state: decision.toState,
        delivery_state: decision.deliveryState,
        provider_reference: providerReference,
        suppression_reason:
          decision.toState === row.state ? undefined : RESOLVED_BY_STATUS,
        status_resolved_at: decision.toState === row.state ? undefined : now,
        released_at: decision.releases ? now : undefined,
        ...(cost
          ? { cost_minor: cost.minor, cost_currency: cost.currency }
          : {}),
        generation: { increment: 1 },
        updated_at: now,
      },
    });
    if (moved.count !== 1) throw new ProviderStatusCasLost();
    await syncRecipientOperation(tx, row, {
      state: decision.toState,
      now,
      providerReference,
      ...(cost ? { cost } : {}),
      reason: RESOLVED_BY_STATUS,
    });

    if (decision.recordsAcceptance && providerReference) {
      await tx.communication_provider_acceptances.createMany({
        data: [
          {
            tenant_id: row.tenant_id,
            channel: row.channel,
            provider: status.provider,
            provider_reference: providerReference,
            segments: row.reserved_segments,
          },
        ],
        skipDuplicates: true,
      });
    }
    await tx.audit_logs.create({
      data: {
        tenant_id: row.tenant_id,
        user_id: null,
        action: 'UPDATE',
        resource_type: 'comm_outbox',
        resource_id: row.id,
        changes: {
          state: decision.toState,
          delivery_state: decision.deliveryState,
          reason: RESOLVED_BY_STATUS,
          provider_status: status.status,
        },
        status: 'success',
      },
    });
    return 'applied';
  });
}
