import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CreateRequisitionDto } from './dto/requisition.dto';
import {
  PROCUREMENT_UNIT_KEY,
  PURCHASE_REQUISITIONS_UNAPPLIED_OMIT,
  requisitionUnits,
} from './procurement-applied-schema.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';

const REQUISITION_TRANSITIONS: Readonly<Record<string, readonly string[]>> = {
  pending: ['approved', 'rejected'],
  approved: ['processing', 'rejected'],
  processing: ['completed', 'rejected'],
  completed: [],
  rejected: [],
};

const money = (v: unknown) =>
  v === null || v === undefined
    ? null
    : new Prisma.Decimal(v as Prisma.Decimal.Value).toFixed(2);

export type ReqRow = {
  id: string;
  tenant_id: string;
  organization_id?: string | null;
  title: string;
  category: string | null;
  description: string | null;
  estimated_cost: unknown;
  currency?: string | null;
  priority: string | null;
  status: string | null;
  created_at: Date | null;
};

/** Normalize a purchase_requisitions row into the portal-facing DTO shape. */
export function toReqDto(r: ReqRow) {
  return {
    id: r.id,
    tenant_id: r.tenant_id,
    organization_id: r.organization_id ?? null,
    title: r.title,
    category: r.category ?? null,
    description: r.description ?? null,
    estimated_cost: money(r.estimated_cost),
    currency: r.currency ?? null,
    priority: r.priority ?? 'normal',
    status: r.status ?? 'pending',
    created_at: r.created_at,
  };
}

/** Add row units through an applied-schema-compatible JSON projection. */
export async function presentRequisitions(
  prisma: PrismaService,
  tenantId: string,
  rows: ReqRow[],
  scope?: ActorOrganizationScope,
) {
  const units = await requisitionUnits(
    prisma,
    tenantId,
    rows.map((row) => row.id),
    scope,
  );
  return rows.map((row) =>
    toReqDto({ ...row, currency: units.get(row.id) ?? row.currency ?? null }),
  );
}

/**
 * INV-AUTHZ-023: enforce the complete approval workflow graph. In particular,
 * pending cannot jump directly to processing/completed and approved cannot
 * skip processing. The graph is intentionally explicit so adding a DTO enum
 * value cannot silently create a new transition.
 */
export function assertRequisitionTransition(from: string, to: string): void {
  if (from === to) {
    // A re-stamp into approved would overwrite the original approver/timestamp.
    if (to === 'approved') {
      throw new BadRequestException('Requisition is already approved');
    }
    return;
  }
  if (!(REQUISITION_TRANSITIONS[from] ?? []).includes(to)) {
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
 * Every effect-bearing input participates in the key so two distinct requests
 * are never collapsed merely because their title and total happen to match.
 * This is a time-windowed server-side guard only — no hard DB constraint.
 */
export function findRecentDuplicateRequisition(
  prisma: Pick<Prisma.TransactionClient, 'purchase_requisitions'>,
  tenantId: string,
  userId: string,
  dto: CreateRequisitionDto,
  organizationId: string | null,
  currency: string,
) {
  const where = {
    tenant_id: tenantId,
    requested_by: userId,
    title: dto.title,
    category: dto.category,
    description: dto.description ?? null,
    estimated_cost: dto.estimated_cost,
    priority: dto.priority,
    organization_id: organizationId,
    [PROCUREMENT_UNIT_KEY]: currency,
    status: 'pending',
    created_at: { gte: new Date(Date.now() - 45_000) },
  };
  return prisma.purchase_requisitions.findFirst({
    where,
    omit: PURCHASE_REQUISITIONS_UNAPPLIED_OMIT,
  });
}
