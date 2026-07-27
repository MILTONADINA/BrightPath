import { BadRequestException } from '@nestjs/common';

// Terminal requisition states match the ProcessRequisitionDto enum's closed
// values ('fulfilled' = stock dispensed, 'rejected' = denied). Once a
// requisition reaches either, no further transition is allowed. 'completed'
// is NOT a DTO-reachable status, so it must not appear here.
const TERMINAL_REQ_STATUSES = ['fulfilled', 'rejected'];
const ALLOWED_REQ_TRANSITIONS: Readonly<Record<string, readonly string[]>> = {
  pending: ['approved', 'rejected'],
  approved: ['fulfilled'],
};

export function assertStoreRequisitionTransition(
  from: string,
  to: string,
  requesterId: string | null,
  actorId: string,
): void {
  if (from === to) {
    throw new BadRequestException(`Requisition is already ${to}`);
  }
  if (TERMINAL_REQ_STATUSES.includes(from)) {
    throw new BadRequestException(
      `Invalid requisition status transition: ${from} → ${to}`,
    );
  }
  // A pending request sent straight to fulfilled disappears from approval
  // oversight; reversing approved to rejected also falsifies its audit trail.
  if (!ALLOWED_REQ_TRANSITIONS[from]?.includes(to)) {
    throw new BadRequestException(
      `Invalid requisition status transition: ${from} → ${to}`,
    );
  }
  // An approver must be independent; otherwise a requester can authorize their
  // own stock issue and remove it from the pending oversight queue.
  if (to === 'approved' && requesterId === actorId) {
    throw new BadRequestException('You cannot approve your own requisition');
  }
}
