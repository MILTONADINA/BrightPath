import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { decideReconcile } from '../common/graph-ux-journeys-policy-helper';
import type { SupportHandoffState } from '../common/graph-ux-journeys-policy-helper';
import type {
  UxJourneysCreateSupportHandoffDto,
  UxJourneysReconcileSupportHandoffDto,
} from './dto/ux-journeys-support-handoff.dto';
import {
  auditSupportHandoff,
  type SupportHandoffActor,
} from './support-handoffs-audit.helper';
import type { SupportHandoffRow } from './support-handoffs-view.helper';

type Tx = Prisma.TransactionClient;

/** Non-disclosing: another tenant's or leaf's handoff looks absent. */
export function supportHandoffNotFound(): DomainException {
  return new DomainException(
    ErrorCode.SUPPORT_HANDOFF_NOT_FOUND,
    'Support handoff not found',
  );
}

export function intentReusedConflict(): ConflictException {
  return new ConflictException({
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    message: 'This intent_id is already bound to different request content.',
  });
}

/** Replay of the same intent returns the original handoff; a different body is refused. */
export function replayOrRefuse(
  existing: SupportHandoffRow,
  actor: SupportHandoffActor,
  digest: string,
): SupportHandoffRow {
  if (
    existing.request_digest !== digest ||
    existing.opened_by !== actor.userId
  ) {
    throw intentReusedConflict();
  }
  return existing;
}

/** Create the handoff, its first event and its audit fact in ONE transaction. */
export async function insertSupportHandoff(
  tx: Tx,
  actor: SupportHandoffActor,
  dto: UxJourneysCreateSupportHandoffDto,
  digest: string,
): Promise<SupportHandoffRow> {
  const row = (await tx.support_handoffs.create({
    data: {
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
      opened_by: actor.userId,
      subject_kind: dto.subject_kind,
      subject_ref: dto.subject_ref,
      minimum_data_ref: dto.minimum_data_ref,
      state: 'OPEN',
      intent_id: dto.intent_id,
      request_digest: digest,
      version: 1,
    },
  })) as SupportHandoffRow;
  await tx.support_handoff_events.create({
    data: {
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
      handoff_id: row.id,
      from_state: null,
      to_state: 'OPEN',
      actor_id: actor.userId,
    },
  });
  await auditSupportHandoff(tx, actor, 'support.handoff.created', row.id);
  return row;
}

/**
 * Reconcile exactly once with compare-and-set on `version`. The handoff
 * records that manual work was reconciled into the authoritative record; it
 * never posts money, creates an approval or writes custody itself.
 */
export async function reconcileSupportHandoff(
  tx: Tx,
  actor: SupportHandoffActor,
  organizationId: string,
  handoffId: string,
  dto: UxJourneysReconcileSupportHandoffDto,
): Promise<SupportHandoffRow> {
  const scope = {
    id: handoffId,
    tenant_id: actor.tenantId,
    organization_id: organizationId,
  };
  const current = (await tx.support_handoffs.findFirst({
    where: scope,
  })) as SupportHandoffRow | null;
  if (!current) throw supportHandoffNotFound();

  const verdict = decideReconcile(
    current.state as SupportHandoffState,
    current.version,
    dto.expected_version,
  );
  if (!verdict.ok) {
    throw new DomainException(
      verdict.refusal === 'already_reconciled'
        ? ErrorCode.SUPPORT_HANDOFF_ALREADY_RECONCILED
        : ErrorCode.SUPPORT_HANDOFF_VERSION_CONFLICT,
      verdict.refusal === 'already_reconciled'
        ? 'This handoff is already reconciled'
        : 'This handoff changed since you read it',
    );
  }

  const now = new Date();
  const updated = await tx.support_handoffs.updateMany({
    where: {
      ...scope,
      version: dto.expected_version,
      state: { in: ['OPEN', 'IN_PROGRESS'] },
    },
    data: {
      state: 'RECONCILED',
      version: { increment: 1 },
      reconciled_at: now,
      reconciled_by: actor.userId,
      reconciliation_ref: dto.reconciliation_ref,
      updated_at: now,
    },
  });
  if (updated.count !== 1) {
    throw new DomainException(
      ErrorCode.SUPPORT_HANDOFF_VERSION_CONFLICT,
      'This handoff changed since you read it',
    );
  }
  await tx.support_handoff_events.create({
    data: {
      tenant_id: actor.tenantId,
      organization_id: organizationId,
      handoff_id: handoffId,
      from_state: current.state,
      to_state: 'RECONCILED',
      actor_id: actor.userId,
    },
  });
  await auditSupportHandoff(tx, actor, 'support.handoff.reconciled', handoffId);
  return (await tx.support_handoffs.findFirst({
    where: scope,
  })) as SupportHandoffRow;
}
