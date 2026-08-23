import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CreateRequisitionDto } from './dto/requisition.dto';

const TERMINAL_REQ_STATUSES = ['completed', 'rejected'];

const n = (v: unknown) => Number(v ?? 0);

export type ReqRow = {
  id: string;
  tenant_id: string;
  title: string;
  category: string | null;
  description: string | null;
  estimated_cost: unknown;
  priority: string | null;
  status: string | null;
  created_at: Date | null;
};

/** Normalize a purchase_requisitions row into the portal-facing DTO shape. */
export function toReqDto(r: ReqRow) {
  return {
    id: r.id,
    tenant_id: r.tenant_id,
    title: r.title,
    category: r.category ?? null,
    description: r.description ?? null,
    estimated_cost: n(r.estimated_cost),
    priority: r.priority ?? 'normal',
    status: r.status ?? 'pending',
    created_at: r.created_at,
  };
}

/**
 * Guard the requisition status state machine. A bare status write would let an
 * already-approved requisition be re-approved (re-stamping approved_by/at) or a
 * terminal one ('completed'/'rejected') be driven back to pending. Rejects a
 * no-op re-stamp into approved and any transition OUT of a terminal status.
 * Throws BadRequestException on an illegal transition; returns void otherwise.
 */
export function assertRequisitionTransition(from: string, to: string): void {
  if (from === to) {
    // A re-stamp into approved would overwrite the original approver/timestamp.
    if (to === 'approved') {
      throw new BadRequestException('Requisition is already approved');
    }
    return;
  }
  if (TERMINAL_REQ_STATUSES.includes(from)) {
    throw new BadRequestException(
      `Invalid requisition status transition: ${from} → ${to}`,
    );
  }
}

/**
 * Idempotency backstop for createRequisition: purchase_requisitions has no
 * @@unique (legitimately-distinct requisitions can share title/cost), so a
 * double-submit would create a duplicate pending requisition. Returns a
 * matching pending row from the same requester within the last ~45s, or null.
 * This is a time-windowed server-side guard only — no hard DB constraint.
 */
export function findRecentDuplicateRequisition(
  prisma: Pick<Prisma.TransactionClient, 'purchase_requisitions'>,
  tenantId: string,
  userId: string,
  dto: CreateRequisitionDto,
) {
  return prisma.purchase_requisitions.findFirst({
    where: {
      tenant_id: tenantId,
      requested_by: userId,
      title: dto.title,
      estimated_cost: dto.estimated_cost,
      status: 'pending',
      created_at: { gte: new Date(Date.now() - 45_000) },
    },
  });
}
