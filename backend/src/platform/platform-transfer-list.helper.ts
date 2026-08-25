import { Prisma } from '@prisma/client';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { TransferRequestStatusFilter } from './dto/transfer-requests-query.dto';
import { PRINCIPAL_TRANSFER_REQUESTS_UNAPPLIED_OMIT } from '../common/pending-schema.helper';

const relations = {
  tenants: { select: { name: true } },
  users_principal_transfer_requests_from_principal_idTousers: {
    select: { email: true },
  },
  users_principal_transfer_requests_to_principal_idTousers: {
    select: { email: true },
  },
} satisfies Prisma.principal_transfer_requestsInclude;

type TransferRow = Omit<
  Prisma.principal_transfer_requestsGetPayload<{ include: typeof relations }>,
  keyof typeof PRINCIPAL_TRANSFER_REQUESTS_UNAPPLIED_OMIT
>;

function statusWhere(
  status: TransferRequestStatusFilter,
): Prisma.principal_transfer_requestsWhereInput {
  return status === 'pending'
    ? { status: 'pending' }
    : { status: { in: ['approved', 'rejected', 'scheduled'] } };
}

function mapTransfer(
  row: TransferRow,
  profiles: Map<string, { full_name: string | null; email: string | null }>,
) {
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    tenant_name: row.tenants?.name || 'Unknown',
    from_principal_id: row.from_principal_id,
    to_principal_id: row.to_principal_id,
    from_principal: profiles.get(row.from_principal_id) || {
      full_name: 'Unknown',
      email:
        row.users_principal_transfer_requests_from_principal_idTousers?.email ||
        '',
    },
    to_principal: profiles.get(row.to_principal_id) || {
      full_name: 'Unknown',
      email:
        row.users_principal_transfer_requests_to_principal_idTousers?.email ||
        '',
    },
    reason: row.reason,
    effective_date: row.effective_date,
    status: row.status,
    approved_by: row.approved_by,
    approved_at: row.approved_at,
    created_at: row.created_at,
  };
}

export async function listPlatformTransferRequests(
  prisma: PrismaService,
  limit = 100,
  after?: string,
  status: TransferRequestStatusFilter = 'pending',
) {
  const safeLimit = Math.min(Math.max(1, Number(limit) || 100), 100);
  const where = statusWhere(status);
  const cursor = decodeCreatedAtCursor(after);
  const [rows, total] = await Promise.all([
    prisma.principal_transfer_requests.findMany({
      where,
      omit: PRINCIPAL_TRANSFER_REQUESTS_UNAPPLIED_OMIT,
      ...createdAtCursorArgs(cursor),
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      include: relations,
      take: safeLimit + 1,
    }),
    prisma.principal_transfer_requests.count({ where }),
  ]);
  const page = toCursorPage(rows, safeLimit, total);
  const profileResults = await prisma.profiles.findMany({
    where: {
      id: {
        in: page.data.flatMap((row) => [
          row.from_principal_id,
          row.to_principal_id,
        ]),
      },
    },
    select: { id: true, full_name: true, email: true },
    take: safeLimit * 2,
  });
  const profileMap = new Map(
    profileResults.map((profile) => [profile.id, profile]),
  );
  return {
    data: page.data.map((row) => mapTransfer(row, profileMap)),
    meta: page.meta,
  };
}
