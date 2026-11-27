import { ForbiddenException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { Prisma } from '@prisma/client';
import {
  CONTACT_CHANGE_SELECT,
  casState,
  contactChangeRefused,
  contactChangeView,
  contactChangeWrongState,
  expireIfDue,
  type ContactChangeRow,
} from './identity-contact-change-state.helper';
import type { ContactChangeDeps } from './identity-contact-change-start.helper';
import type {
  IdentityContactChangeOperatorEvidenceDto,
  IdentityContactChangeViewDto,
} from './dto/identity-account.dto';

/**
 * US-21.4 / FR-027 (a), LB-06-F08: when the old channel is lost, an operator
 * records out-of-band evidence instead of an old-channel code:
 * - the operator records the call-back reference (call-back to the number in
 *   the signed agreement; only an opaque reference is stored);
 * - where a second administrator exists, a DIFFERENT administrator confirms;
 *   where none exists, that fact is recorded (second_admin_absent) and the
 *   evidence alone proves the old leg.
 * Neither the operator nor the confirmer may be the principal changing the
 * contact, and the confirmer may not be the operator. Both steps are tenant
 * predicated and audited with opaque ids only.
 */
export interface OperatorContext {
  tenantId: string;
  operatorId: string;
  now: Date;
}

async function loadForOperator(
  deps: ContactChangeDeps,
  ctx: OperatorContext,
  id: string,
): Promise<ContactChangeRow> {
  const row = await deps.prisma.identity_contact_changes.findFirst({
    where: { id, tenant_id: ctx.tenantId },
    select: CONTACT_CHANGE_SELECT,
  });
  if (!row) throw contactChangeRefused();
  if (row.principal_id === ctx.operatorId) {
    throw new ForbiddenException('This action is not permitted.');
  }
  return expireIfDue(deps.prisma, row, ctx.now);
}

export async function recordOperatorEvidence(
  deps: ContactChangeDeps,
  ctx: OperatorContext,
  id: string,
  body: IdentityContactChangeOperatorEvidenceDto,
): Promise<IdentityContactChangeViewDto> {
  const row = await loadForOperator(deps, ctx, id);
  if (row.state !== 'open' || row.old_proof_method !== 'operator_assisted') {
    throw contactChangeWrongState();
  }
  if (row.operator_id) {
    // Retry by the same operator answers the recorded state; anyone else is refused.
    if (row.operator_id === ctx.operatorId) return contactChangeView(row);
    throw contactChangeWrongState();
  }
  const second = await deps.ports.secondAdministratorAvailable({
    tenantId: ctx.tenantId,
    principalId: row.principal_id,
    operatorId: ctx.operatorId,
  });
  const evidence = {
    operator_id: ctx.operatorId,
    operator_callback_ref: body.callback_ref,
    operator_recorded_at: ctx.now,
  };
  const next = await deps.prisma.$transaction(async (tx) => {
    const updated = second
      ? await casState(tx, row, 'open', ctx.now, evidence)
      : await casState(tx, row, 'old_proven', ctx.now, {
          ...evidence,
          second_admin_absent: true,
          proof_old_ref: `operator:${randomUUID()}`,
          old_proven_at: ctx.now,
        });
    if (!updated) return null;
    await audit(tx, ctx, row.id, 'identity.contact.old_channel_evidence', {
      version: updated.version,
      second_admin_required: second,
    });
    return updated;
  });
  if (!next) throw contactChangeWrongState();
  return contactChangeView(next);
}

export async function confirmOperatorEvidence(
  deps: ContactChangeDeps,
  ctx: OperatorContext,
  id: string,
): Promise<IdentityContactChangeViewDto> {
  const row = await loadForOperator(deps, ctx, id);
  if (row.state === 'old_proven') return contactChangeView(row);
  if (
    row.state !== 'open' ||
    row.old_proof_method !== 'operator_assisted' ||
    !row.operator_id
  ) {
    throw contactChangeWrongState();
  }
  if (row.operator_id === ctx.operatorId) {
    throw new ForbiddenException('This action is not permitted.');
  }
  const next = await deps.prisma.$transaction(async (tx) => {
    const updated = await casState(tx, row, 'old_proven', ctx.now, {
      second_admin_id: ctx.operatorId,
      second_admin_absent: false,
      proof_old_ref: `operator:${randomUUID()}`,
      old_proven_at: ctx.now,
    });
    if (!updated) return null;
    await audit(tx, ctx, row.id, 'identity.contact.old_channel_confirmed', {
      version: updated.version,
    });
    return updated;
  });
  if (!next) throw contactChangeWrongState();
  return contactChangeView(next);
}

async function audit(
  tx: Prisma.TransactionClient,
  ctx: OperatorContext,
  changeId: string,
  action: string,
  changes: Prisma.InputJsonObject,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: ctx.tenantId,
      user_id: ctx.operatorId,
      action,
      resource_type: 'identity_contact_change',
      resource_id: changeId,
      status: 'success',
      changes,
    },
  });
}
