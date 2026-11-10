import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { createHash } from 'crypto';
import type {
  EstablishRecipientLinkDto,
  RecipientLinkAction,
} from './dto/comm-recipient-link.dto';

export const ACTIVE_STATES = ['established', 'narrowed'];
export const OPEN_STATES = ['established', 'narrowed', 'disputed'];

/** Idempotency digest of an establish request; a reused intent must match it. */
export function establishDigest(
  dto: Pick<
    EstablishRecipientLinkDto,
    'learner_ref' | 'person_ref' | 'purpose'
  >,
  from: Date,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        dto.learner_ref,
        dto.person_ref,
        dto.purpose,
        from.toISOString(),
      ]),
    )
    .digest('hex');
}

/**
 * features/feature-09 FR-015 (BP-COMMS-RECIPIENT-LINK-001). The pure transition
 * rules and the audit writer shared by RecipientLinkService. Kept out of the service
 * so the service stays under the 200-line cap.
 */

/**
 * The next state for an action, or null when the transition is refused. A revoked
 * relationship is closed; a disputed one is only suspended, never reopened here.
 */
export function nextRecipientLinkState(
  action: RecipientLinkAction,
  current: string,
): string | null {
  if (current === 'revoked') return null;
  if (action === 'dispute') return current === 'disputed' ? null : 'disputed';
  if (action === 'narrow') return 'narrowed';
  return 'revoked';
}

/** The effective end after an action; revoke ends the relationship now. */
export function nextRecipientLinkEnd(
  action: RecipientLinkAction,
  current: { effective_from: Date; effective_to: Date | null },
  requestedEnd: string | undefined,
  now: Date,
): Date | null {
  if (action === 'narrow') {
    if (!requestedEnd) {
      throw new BadRequestException('RECIPIENT_LINK_NARROW_REQUIRES_END');
    }
    const end = new Date(requestedEnd);
    const insideCurrent = !current.effective_to || end < current.effective_to;
    if (end <= current.effective_from || !insideCurrent) {
      throw new BadRequestException('RECIPIENT_LINK_NARROW_OUTSIDE_INTERVAL');
    }
    return end;
  }
  if (action === 'revoke') {
    return !current.effective_to || current.effective_to > now
      ? now
      : current.effective_to;
  }
  return current.effective_to;
}

export async function auditRecipientLink(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  args: {
    tenantId: string;
    actorId: string;
    action: string;
    resourceId: string;
    changes: Prisma.InputJsonObject;
  },
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: args.tenantId,
      user_id: args.actorId,
      action: args.action,
      resource_type: 'comm_recipient_relationship',
      resource_id: args.resourceId,
      changes: args.changes,
      status: 'success',
    },
  });
}
