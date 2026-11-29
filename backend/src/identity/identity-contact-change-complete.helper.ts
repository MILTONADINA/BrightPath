import { Logger } from '@nestjs/common';
import { recordNativeSessionEnds } from '../auth/native-custody-session-end.helper';
import type { ContactChannel } from './identity-contact-change-crypto.helper';
import {
  casState,
  contactChangeUnavailable,
  contactChangeView,
  loadOwnContactChange,
  type ContactChangeRow,
} from './identity-contact-change-state.helper';
import type {
  ContactChangeContext,
  ContactChangeDeps,
} from './identity-contact-change-start.helper';
import type { IdentityContactChangeViewDto } from './dto/identity-account.dto';

/**
 * US-21.4 / FR-027 (d) and (e): finish one new_proven change.
 *
 * 1. Apply at the provider through the port (idempotent by change id).
 *    `conflict` (for example a recycled login contact still held by another
 *    subject) ends the change `disputed`: nothing is merged or rebound, no
 *    session is touched, and the caller is routed to recovery with neutral
 *    wording. `failed` keeps new_proven; the same step is retried.
 * 2. Revoke every OTHER provider/web session through the port before commit.
 * 3. One transaction: compare-and-set to completed, deactivate every other
 *    BrightPath session row of the principal in this tenant, and write the
 *    audit fact identity.contact.changed with opaque ids only.
 * 4. After commit, notify the old channel; the notice port takes no contact
 *    value, so it cannot reveal the new one. An unreachable old channel does
 *    not undo the change (FR-027 d: "when reachable").
 */
const logger = new Logger('IdentityContactChange');

export async function completeContactChange(
  deps: ContactChangeDeps,
  ctx: ContactChangeContext,
  row: ContactChangeRow,
  newContact: string,
): Promise<IdentityContactChangeViewDto> {
  const channel = row.channel as ContactChannel;
  const applied = await deps.ports.applyContact({
    tenantId: ctx.tenantId,
    principalId: ctx.principalId,
    channel,
    changeId: row.id,
    contact: newContact,
  });
  if (applied === 'failed') throw contactChangeUnavailable();
  if (applied === 'conflict') return settleDisputed(deps, ctx, row);

  const revoked = await deps.ports.revokeOtherSessions({
    tenantId: ctx.tenantId,
    principalId: ctx.principalId,
    keepSessionId: ctx.sessionId,
  });
  if (revoked !== 'revoked') throw contactChangeUnavailable();

  const done = await deps.prisma.$transaction(async (tx) => {
    const next = await casState(tx, row, 'completed', ctx.now, {
      completed_at: ctx.now,
    });
    if (!next) return null;
    await tx.user_sessions.updateMany({
      where: {
        user_id: ctx.principalId,
        tenant_id: ctx.tenantId,
        is_active: true,
        ...(ctx.sessionId ? { session_token: { not: ctx.sessionId } } : {}),
      },
      data: { is_active: false, ended_at: ctx.now, updated_at: ctx.now },
    });
    // ADR-012 F18: a native-bound session ended here is audited in this tx.
    await recordNativeSessionEnds(tx, {
      userId: ctx.principalId,
      tenantId: ctx.tenantId,
      endedAt: ctx.now,
      actor: 'SERVER_POLICY',
    });
    await tx.audit_logs.create({
      data: {
        tenant_id: ctx.tenantId,
        user_id: ctx.principalId,
        action: 'identity.contact.changed',
        resource_type: 'identity_contact_change',
        resource_id: row.id,
        status: 'success',
        changes: {
          version: next.version,
          channel,
          old_proof_method: row.old_proof_method,
        },
      },
    });
    return next;
  });
  if (!done) {
    // Lost the compare-and-set to a concurrent retry: answer its outcome.
    return contactChangeView(
      await loadOwnContactChange(deps.prisma, ctx, row.id, ctx.now),
    );
  }
  await notifyOldChannel(deps, ctx, row);
  return contactChangeView(done);
}

async function settleDisputed(
  deps: ContactChangeDeps,
  ctx: ContactChangeContext,
  row: ContactChangeRow,
): Promise<IdentityContactChangeViewDto> {
  const done = await deps.prisma.$transaction(async (tx) => {
    const next = await casState(tx, row, 'disputed', ctx.now, {});
    if (!next) return null;
    await tx.audit_logs.create({
      data: {
        tenant_id: ctx.tenantId,
        user_id: ctx.principalId,
        action: 'identity.contact.change_disputed',
        resource_type: 'identity_contact_change',
        resource_id: row.id,
        status: 'failure',
        changes: { version: next.version, reason_class: 'provider_conflict' },
      },
    });
    return next;
  });
  return contactChangeView(
    done ?? (await loadOwnContactChange(deps.prisma, ctx, row.id, ctx.now)),
  );
}

async function notifyOldChannel(
  deps: ContactChangeDeps,
  ctx: ContactChangeContext,
  row: ContactChangeRow,
): Promise<void> {
  try {
    await deps.ports.sendOldChannelNotice({
      tenantId: ctx.tenantId,
      principalId: ctx.principalId,
      channel: row.channel as ContactChannel,
      changeId: row.id,
    });
  } catch {
    // Opaque id only: never the contact or the provider error text.
    logger.warn(`contact change notice not delivered change=${row.id}`);
  }
}
