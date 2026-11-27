import { randomUUID } from 'crypto';
import type { PrismaService } from '../prisma/prisma.service';
import {
  requireIdentityCeremonyConfig,
  type IdentityCeremonyConfig,
} from './identity-ceremony.config';
import {
  contactChangeRequestDigest,
  digestContact,
  hashContactCode,
  issueContactCode,
} from './identity-contact-change-crypto.helper';
import type { ContactChangePorts } from './identity-contact-change.ports';
import {
  CONTACT_CHANGE_SELECT,
  OPEN_CONTACT_CHANGE_STATES,
  casState,
  contactChangeAlreadyOpen,
  contactChangeBudgetSpent,
  contactChangeNotStarted,
  contactChangeView,
  expireIfDue,
  intentReusedWithDifferentRequest,
  type ContactChangeRow,
} from './identity-contact-change-state.helper';
import { isUniqueViolation } from './learner-relationship-write.helper';
import type {
  IdentityContactChangeStartDto,
  IdentityContactChangeViewDto,
} from './dto/identity-account.dto';

/**
 * US-21.4 / FR-027 start: open one change for the caller's own principal.
 *
 * ZERO_OR_ONE by (tenant, principal, intent_id): a retry after a lost response
 * returns the same row and sends nothing again; the same intent with another
 * contact digest is IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST.
 *
 * Enumeration-neutral: the new contact is never looked up against any other
 * account (contact is not an identity key, FR-010), so the answer is the same
 * whether or not another account already uses it. A recycled contact can be
 * bound to THIS principal only by proving it and only at the provider, which
 * answers `conflict` without any merge or rebind (see the complete helper).
 *
 * Budget: at most BFF_VERIFICATION_LIMIT code issues per principal per
 * BFF_VERIFICATION_WINDOW_SECONDS, read from the validated ceremony config.
 */
export interface ContactChangeContext {
  tenantId: string;
  principalId: string;
  /** The caller's own session id (kept on completion, FR-027 e). */
  sessionId: string | null;
  now: Date;
}

export interface ContactChangeDeps {
  prisma: PrismaService;
  ports: ContactChangePorts;
}

export async function startContactChange(
  deps: ContactChangeDeps,
  ctx: ContactChangeContext,
  body: IdentityContactChangeStartDto,
): Promise<IdentityContactChangeViewDto> {
  const config = requireIdentityCeremonyConfig();
  const oldLost = body.old_channel_lost === true;
  const newDigest = digestContact(body.channel, body.new_contact);
  const requestDigest = contactChangeRequestDigest(ctx.principalId, {
    channel: body.channel,
    new_contact_digest: newDigest,
    old_channel_lost: oldLost,
  });
  const replay = await replayIntent(deps.prisma, ctx, body.intent_id);
  if (replay) {
    if (replay.request_digest !== requestDigest) {
      throw intentReusedWithDifferentRequest();
    }
    return contactChangeView(await expireIfDue(deps.prisma, replay, ctx.now));
  }
  await assertVerificationBudget(deps.prisma, ctx, config);
  await assertNoOpenChange(deps.prisma, ctx);

  const id = randomUUID();
  const oldCode = oldLost ? null : issueContactCode();
  const newCode = issueContactCode();
  let row: ContactChangeRow;
  try {
    row = await deps.prisma.$transaction(async (tx) => {
      const created = await tx.identity_contact_changes.create({
        data: {
          id,
          tenant_id: ctx.tenantId,
          principal_id: ctx.principalId,
          channel: body.channel,
          new_contact_digest: newDigest,
          request_digest: requestDigest,
          intent_id: body.intent_id,
          old_proof_method: oldLost ? 'operator_assisted' : 'code',
          old_code_hash: oldCode ? hashContactCode(id, 'old', oldCode) : null,
          new_code_hash: hashContactCode(id, 'new', newCode),
          state: 'open',
          expires_at: new Date(
            ctx.now.getTime() + config.verificationWindowSeconds * 1000,
          ),
          version: 1,
        },
        select: CONTACT_CHANGE_SELECT,
      });
      await tx.identity_contact_change_code_issues.create({
        data: {
          tenant_id: ctx.tenantId,
          principal_id: ctx.principalId,
          change_id: id,
          created_at: ctx.now,
        },
      });
      return created;
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // A concurrent retry of the same intent wins: answer its row.
    const raced = await replayIntent(deps.prisma, ctx, body.intent_id);
    if (raced && raced.request_digest === requestDigest) {
      return contactChangeView(raced);
    }
    if (raced) throw intentReusedWithDifferentRequest();
    throw contactChangeAlreadyOpen();
  }
  return contactChangeView(
    await deliverCodes(deps, ctx, row, body, oldCode, newCode),
  );
}

async function deliverCodes(
  deps: ContactChangeDeps,
  ctx: ContactChangeContext,
  row: ContactChangeRow,
  body: IdentityContactChangeStartDto,
  oldCode: string | null,
  newCode: string,
): Promise<ContactChangeRow> {
  const newResult = await deps.ports.sendNewChannelCode({
    tenantId: ctx.tenantId,
    channel: body.channel,
    changeId: row.id,
    contact: body.new_contact,
    code: newCode,
  });
  if (newResult !== 'sent') {
    await casState(deps.prisma, row, 'cancelled', ctx.now, {
      old_code_hash: null,
      new_code_hash: null,
      cancelled_at: ctx.now,
    });
    throw contactChangeNotStarted();
  }
  if (!oldCode) return row;
  const oldResult = await deps.ports.sendOldChannelCode({
    tenantId: ctx.tenantId,
    principalId: ctx.principalId,
    channel: body.channel,
    changeId: row.id,
    code: oldCode,
  });
  if (oldResult === 'sent') return row;
  // Old channel lost or failing: route to operator-assisted recovery
  // (LB-06-F08) instead of letting the new channel alone prove authority.
  const routed = await casState(deps.prisma, row, 'open', ctx.now, {
    old_proof_method: 'operator_assisted',
    old_code_hash: null,
  });
  return routed ?? row;
}

async function replayIntent(
  prisma: PrismaService,
  ctx: ContactChangeContext,
  intentId: string,
): Promise<ContactChangeRow | null> {
  return prisma.identity_contact_changes.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      principal_id: ctx.principalId,
      intent_id: intentId,
    },
    select: CONTACT_CHANGE_SELECT,
  });
}

async function assertVerificationBudget(
  prisma: PrismaService,
  ctx: ContactChangeContext,
  config: IdentityCeremonyConfig,
): Promise<void> {
  const since = new Date(
    ctx.now.getTime() - config.verificationWindowSeconds * 1000,
  );
  const issued = await prisma.identity_contact_change_code_issues.count({
    where: {
      tenant_id: ctx.tenantId,
      principal_id: ctx.principalId,
      created_at: { gte: since },
    },
  });
  if (issued >= config.verificationLimit) throw contactChangeBudgetSpent();
}

async function assertNoOpenChange(
  prisma: PrismaService,
  ctx: ContactChangeContext,
): Promise<void> {
  const open = await prisma.identity_contact_changes.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      principal_id: ctx.principalId,
      state: { in: [...OPEN_CONTACT_CHANGE_STATES] },
    },
    select: CONTACT_CHANGE_SELECT,
  });
  if (!open) return;
  const current = await expireIfDue(prisma, open, ctx.now);
  if (OPEN_CONTACT_CHANGE_STATES.includes(current.state as never)) {
    throw contactChangeAlreadyOpen();
  }
}
