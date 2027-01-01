import { keepSuspended } from '../identity/guardian-hold-pickup.helper';
import { auditTransport } from './transport-access.helper';
import type { Db, TransportContext } from './transport-core.helper';
import { BadRequestException, ConflictException } from '@nestjs/common';
import type { transport_handover_authorities } from '@prisma/client';
import { IssueHandoverAuthorityDto } from './dto/transport-handover-authorities.dto';
import { PICKUP_REVIEW_SENTENCE } from '../guardians/guardian-review-required';

/** Feature 38 FR-015 (PROVISIONAL) bounds: an authority ends, and is not backdated. */
const MAX_SPAN_MS = 366 * 86_400_000;
const BACKDATE_MS = 5 * 60_000;

export const authorityView = (row: transport_handover_authorities) => ({
  id: row.id,
  student_id: row.student_id,
  recipient_ref: row.recipient_ref,
  valid_from: row.valid_from,
  valid_to: row.valid_to,
  revoked_at: row.revoked_at,
  created_by: row.created_by,
  created_at: row.created_at,
});

export function assertAuthorityWindow(from: Date, to: Date, now: Date): void {
  if (
    to <= from ||
    to <= now ||
    to.getTime() - from.getTime() > MAX_SPAN_MS ||
    from.getTime() < now.getTime() - BACKDATE_MS
  ) {
    throw new BadRequestException({
      code: 'TRANSPORT.AUTHORITY.WINDOW_INVALID',
      message:
        'The authority must start now or later, end after it starts and last at most 366 days.',
    });
  }
}

/** Is the stored row the one this request would have written? */
export const sameAuthority = (
  row: transport_handover_authorities,
  dto: IssueHandoverAuthorityDto,
): boolean =>
  row.student_id === dto.student_id &&
  row.recipient_ref === dto.recipient_ref &&
  row.valid_from.getTime() === new Date(dto.valid_from).getTime() &&
  row.valid_to?.getTime() === new Date(dto.valid_to).getTime();

export async function assertNoOverlap(
  tx: Db,
  scope: Pick<
    transport_handover_authorities,
    'tenant_id' | 'organization_id' | 'student_id' | 'recipient_ref'
  >,
  from: Date,
  to: Date,
) {
  const overlapping = await tx.transport_handover_authorities.findFirst({
    where: {
      ...scope,
      revoked_at: null,
      valid_from: { lt: to },
      OR: [{ valid_to: null }, { valid_to: { gt: from } }],
    },
    select: { id: true },
  });
  if (overlapping) throw authorityOverlap();
}

export const authorityOverlap = () =>
  new ConflictException({
    code: 'TRANSPORT.AUTHORITY.OVERLAP',
    message:
      'This learner already has an unrevoked authority for this recipient in that period.',
  });

export const authorityRaced = () =>
  new ConflictException({
    code: 'TRANSPORT.AUTHORITY.CONCURRENT',
    message: 'Another change was made at the same time. Retry the request.',
  });

/** Suspended by a guardian hold: the lift must no longer give it back. */
export async function revokeSuspended(
  tx: Db,
  ctx: TransportContext,
  id: string,
  reason: string,
) {
  if (await keepSuspended(tx, ctx.tenantId, 'handover', id))
    await auditTransport(
      tx,
      ctx,
      'transport.handover_authority.revoke',
      { type: 'transport_handover_authority', id },
      { reason },
    );
}

/** The answer to an issue: one that a pickup review holds says so. */
export const issuedView = (row: Parameters<typeof authorityView>[0]) =>
  row.revoked_at
    ? { ...authorityView(row), suspended_reason: PICKUP_REVIEW_SENTENCE }
    : authorityView(row);

/** A second revocation records the reason while a pickup review holds the authority. */
export async function revokedAgain(
  tx: Db,
  ctx: TransportContext,
  row: Parameters<typeof authorityView>[0] & { id: string },
  reason: string,
) {
  await revokeSuspended(tx, ctx, row.id, reason);
  return authorityView(row);
}
