import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ListBankTransfersQueryDto } from './dto/bank-transfer.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentOrganizationWhere } from '../finance/finance-organization-scope.helper';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

export type ReviewableBankTransfer = {
  id: string;
  amount: Prisma.Decimal;
  currency: string | null;
  payment_reference: string | null;
  status: string;
  notes: string | null;
  metadata: Prisma.JsonValue | null;
  created_at: Date;
  invoices: { invoice_number: string } | null;
};

export type ReviewDestinationAccount = {
  id: string;
  bank_name: string;
  account_name: string;
  account_number: string;
};

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Read the server-written destination account identity without trusting JSON. */
export function destinationAccountId(
  metadata: Prisma.JsonValue | null,
): string | null {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return null;
  }
  const value = metadata.bank_account_id;
  return typeof value === 'string' && UUID.test(value) ? value : null;
}

/** Project only evidence actually persisted by the payer submission flow. */
export function projectBankTransferReview(
  row: ReviewableBankTransfer,
  account?: ReviewDestinationAccount,
) {
  return {
    id: row.id,
    reference_number: row.payment_reference,
    amount: row.amount.toFixed(2),
    currency: row.currency,
    status: row.status,
    created_at: row.created_at.toISOString(),
    invoice_number: row.invoices?.invoice_number ?? null,
    submitted_notes: row.notes,
    destination_account: account
      ? {
          bank_name: account.bank_name,
          account_name: account.account_name,
          account_number: account.account_number,
        }
      : null,
  };
}

/** Tenant-scoped, stable cursor page for the live finance review queue. */
export async function listBankTransferReviews(
  prisma: PrismaService,
  tenantId: string,
  query: ListBankTransfersQueryDto,
  actorScope?: ActorOrganizationScope,
) {
  const search = query.search?.trim();
  const limit = Math.min(query.limit ?? 50, 100);
  const rows = await prisma.payments.findMany({
    where: {
      tenant_id: tenantId,
      ...paymentOrganizationWhere(actorScope, tenantId),
      payment_method: 'bank_transfer',
      deleted_at: null,
      ...(query.status ? { status: query.status } : {}),
      ...(search
        ? {
            OR: [
              {
                payment_reference: {
                  contains: search,
                  mode: 'insensitive' as const,
                },
              },
              {
                invoices: {
                  is: {
                    invoice_number: {
                      contains: search,
                      mode: 'insensitive' as const,
                    },
                  },
                },
              },
            ],
          }
        : {}),
    },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...callerCursorArgs(query.cursor),
    select: {
      id: true,
      amount: true,
      currency: true,
      payment_reference: true,
      status: true,
      notes: true,
      metadata: true,
      created_at: true,
      invoices: { select: { invoice_number: true } },
    },
  });
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const accountIds = [
    ...new Set(
      page
        .map((row) => destinationAccountId(row.metadata))
        .filter((id): id is string => id !== null),
    ),
  ];
  const accounts = accountIds.length
    ? await prisma.bank_accounts.findMany({
        where: { tenant_id: tenantId, id: { in: accountIds } },
        take: accountIds.length,
        select: {
          id: true,
          bank_name: true,
          account_name: true,
          account_number: true,
        },
      })
    : [];
  const byId = new Map(accounts.map((account) => [account.id, account]));
  return {
    data: page.map((row) =>
      projectBankTransferReview(
        row,
        byId.get(destinationAccountId(row.metadata) ?? ''),
      ),
    ),
    meta: {
      has_more: hasMore,
      next_cursor: hasMore ? (page.at(-1)?.id ?? null) : null,
    },
  };
}
