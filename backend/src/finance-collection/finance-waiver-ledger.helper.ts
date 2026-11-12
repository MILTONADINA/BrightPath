import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceOrganizationWhere } from '../finance/finance-organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { computeObligationHeadroom } from './ledger/ledger-headroom.helper';
import type {
  FinanceWaiverListQueryDto,
  FinanceWaiverResponseDto,
} from './dto/finance-waiver.dto';

type Tx = Prisma.TransactionClient;

/** Obligation states that can never receive a waiver. */
const CLOSED_OBLIGATION_STATUSES = ['cancelled', 'void', 'voided', 'draft'];

export interface WaiverObligation {
  id: string;
  studentId: string;
  organizationId: string;
  currency: string | null;
  headroom: Prisma.Decimal;
}

/**
 * Load one obligation inside the caller's school scope and compute its exact
 * waiver headroom: the one obligation headroom shared with allocation and
 * credit (total − legacy paid − net allocations − credits − waivers).
 * The obligation itself is never edited: a waiver is its own ledger fact and
 * never touches `amount_paid`, so it cannot impersonate payment (FR-020).
 */
export async function loadWaiverObligation(
  tx: Tx,
  args: {
    tenantId: string;
    invoiceId: string;
    scope: ActorOrganizationScope;
    includeRequested: boolean;
    excludeWaiverId?: string;
  },
): Promise<WaiverObligation> {
  const invoice = await tx.invoices.findFirst({
    where: {
      id: args.invoiceId,
      tenant_id: args.tenantId,
      deleted_at: null,
      ...invoiceOrganizationWhere(args.scope, args.tenantId),
    },
    select: {
      id: true,
      student_id: true,
      total_amount: true,
      amount_paid: true,
      currency: true,
      status: true,
      students: { select: { organization_id: true } },
    },
  });
  if (!invoice) throw new NotFoundException('Obligation not found');
  if (CLOSED_OBLIGATION_STATUSES.includes(invoice.status)) {
    throw new UnprocessableEntityException(
      'This obligation is not open for a waiver',
    );
  }
  const organizationId = invoice.students?.organization_id;
  if (!organizationId) {
    throw new UnprocessableEntityException(
      'The obligation has no school; it cannot be waived until corrected',
    );
  }
  // US-19.5: the waiver reads the ONE obligation headroom shared with
  // allocation and credit (requested and applied holds alike), so a racing
  // waiver and credit conserve outstanding value. `includeRequested` is kept
  // for callers; requested holds always reserve.
  void args.includeRequested;
  const shared = await computeObligationHeadroom(tx, {
    tenantId: args.tenantId,
    organizationId,
    obligationId: invoice.id,
    total: invoice.total_amount,
    amountPaid: invoice.amount_paid,
    excludeWaiverId: args.excludeWaiverId,
  });
  const headroom = shared.headroom;
  return {
    id: invoice.id,
    studentId: invoice.student_id,
    organizationId,
    currency: invoice.currency,
    headroom,
  };
}

export function toWaiverResponse(row: {
  id: string;
  invoice_id: string;
  amount: Prisma.Decimal;
  currency: string;
  status: string;
  version: number;
}): FinanceWaiverResponseDto {
  return {
    id: row.id,
    invoice_id: row.invoice_id,
    amount: new Prisma.Decimal(row.amount).toFixed(2),
    currency: row.currency,
    status: row.status as FinanceWaiverResponseDto['status'],
    version: row.version,
    kind: 'waiver',
  };
}

/** Bounded cursor page (≤100) with declared completeness (FR-002). */
export async function listWaivers(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  query: FinanceWaiverListQueryDto,
) {
  const limit = Math.min(query.limit ?? 50, 100);
  const rows = await prisma.finance_waivers.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: { in: scope.organizationIds },
      ...(query.invoice_id ? { invoice_id: query.invoice_id } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const page = rows.slice(0, limit);
  const hasMore = rows.length > limit;
  return {
    data: page.map(toWaiverResponse),
    next_cursor: hasMore ? page[page.length - 1].id : null,
    complete: !hasMore,
  };
}
