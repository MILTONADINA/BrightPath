import { randomUUID } from 'crypto';
import { requireIdentityCeremonyConfig } from './identity-ceremony.config';
import {
  digestContact,
  digestsEqual,
  hashContactCode,
  type ContactChannel,
  type ContactProofLeg,
} from './identity-contact-change-crypto.helper';
import {
  casState,
  contactChangeRefused,
  contactChangeView,
  contactChangeWrongState,
  loadOwnContactChange,
  type ContactChangeRow,
  type ContactChangeState,
} from './identity-contact-change-state.helper';
import { completeContactChange } from './identity-contact-change-complete.helper';
import type {
  ContactChangeContext,
  ContactChangeDeps,
} from './identity-contact-change-start.helper';
import type {
  IdentityContactChangeProveNewDto,
  IdentityContactChangeProveOldDto,
  IdentityContactChangeViewDto,
} from './dto/identity-account.dto';

/**
 * US-21.4 / FR-027 (a) and (b): single-use codes for the old and the new
 * channel. Each leg allows at most BFF_VERIFICATION_LIMIT attempts (validated
 * ceremony config); the last wrong attempt cancels the change. A correct code
 * is erased on use. Every refusal is the one neutral REFUSED answer.
 *
 * A retry after a lost response finds the change already past the step and
 * answers its current state without a second effect.
 */
const PAST_OLD_PROOF: readonly ContactChangeState[] = [
  'old_proven',
  'new_proven',
  'completed',
  'disputed',
];
const SETTLED: readonly ContactChangeState[] = ['completed', 'disputed'];

export async function proveOldChannel(
  deps: ContactChangeDeps,
  ctx: ContactChangeContext,
  id: string,
  body: IdentityContactChangeProveOldDto,
): Promise<IdentityContactChangeViewDto> {
  const config = requireIdentityCeremonyConfig();
  const row = await loadOwnContactChange(deps.prisma, ctx, id, ctx.now);
  if (PAST_OLD_PROOF.includes(row.state as ContactChangeState)) {
    return contactChangeView(row);
  }
  if (row.state !== 'open' || row.old_proof_method !== 'code') {
    throw contactChangeWrongState();
  }
  await verifyLeg(deps, ctx, row, 'old', body.code, config.verificationLimit);
  const proven = await casState(deps.prisma, row, 'old_proven', ctx.now, {
    old_code_hash: null,
    proof_old_ref: `otp:${randomUUID()}`,
    old_proven_at: ctx.now,
  });
  if (proven) return contactChangeView(proven);
  return contactChangeView(
    await loadOwnContactChange(deps.prisma, ctx, id, ctx.now),
  );
}

export async function proveNewChannel(
  deps: ContactChangeDeps,
  ctx: ContactChangeContext,
  id: string,
  body: IdentityContactChangeProveNewDto,
): Promise<IdentityContactChangeViewDto> {
  const config = requireIdentityCeremonyConfig();
  let row = await loadOwnContactChange(deps.prisma, ctx, id, ctx.now);
  if (SETTLED.includes(row.state as ContactChangeState)) {
    return contactChangeView(row);
  }
  const presented = digestContact(
    row.channel as ContactChannel,
    body.new_contact,
  );
  if (row.state === 'old_proven') {
    // The contact must be the one the code was sent to; a mismatch spends an
    // attempt exactly like a wrong code, so the two are indistinguishable.
    const code = digestsEqual(row.new_contact_digest, presented)
      ? body.code
      : '';
    await verifyLeg(deps, ctx, row, 'new', code, config.verificationLimit);
    const proven = await casState(deps.prisma, row, 'new_proven', ctx.now, {
      new_code_hash: null,
      proof_new_ref: `otp:${randomUUID()}`,
      new_proven_at: ctx.now,
    });
    row =
      proven ?? (await loadOwnContactChange(deps.prisma, ctx, id, ctx.now));
  }
  if (row.state !== 'new_proven') {
    if (SETTLED.includes(row.state as ContactChangeState)) {
      return contactChangeView(row);
    }
    throw contactChangeWrongState();
  }
  // Retry after a failed apply: the code is spent, the contact still binds.
  if (!digestsEqual(row.new_contact_digest, presented)) {
    throw contactChangeRefused();
  }
  return completeContactChange(deps, ctx, row, body.new_contact);
}

/** Count one attempt; refuse (and cancel on the last) unless the code matches. */
async function verifyLeg(
  deps: ContactChangeDeps,
  ctx: ContactChangeContext,
  row: ContactChangeRow,
  leg: ContactProofLeg,
  code: string,
  limit: number,
): Promise<void> {
  const stored = leg === 'old' ? row.old_code_hash : row.new_code_hash;
  const attempts =
    leg === 'old' ? row.old_code_attempts : row.new_code_attempts;
  if (attempts >= limit) {
    await cancelSpent(deps, ctx, row);
    throw contactChangeRefused();
  }
  if (code && digestsEqual(stored, hashContactCode(row.id, leg, code))) {
    return;
  }
  const field = leg === 'old' ? 'old_code_attempts' : 'new_code_attempts';
  const counted = await casState(
    deps.prisma,
    row,
    row.state as ContactChangeState,
    ctx.now,
    { [field]: attempts + 1 },
  );
  if (counted && attempts + 1 >= limit) await cancelSpent(deps, ctx, counted);
  throw contactChangeRefused();
}

async function cancelSpent(
  deps: ContactChangeDeps,
  ctx: ContactChangeContext,
  row: ContactChangeRow,
): Promise<void> {
  await casState(deps.prisma, row, 'cancelled', ctx.now, {
    old_code_hash: null,
    new_code_hash: null,
    cancelled_at: ctx.now,
    cancel_reason: 'attempts_spent',
  });
}
