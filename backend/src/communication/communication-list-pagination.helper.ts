import { Prisma } from '@prisma/client';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';

export interface CommunicationPageQuery {
  page?: number;
  limit?: number;
  after?: string;
}

async function listPage<T extends { id: string; created_at: Date | null }>(
  findMany: (args: Record<string, unknown>) => Promise<T[]>,
  count: (args: Record<string, unknown>) => Promise<number>,
  where: Record<string, unknown>,
  query: CommunicationPageQuery,
) {
  const limit = Math.min(Math.max(1, query.limit ?? 100), 100);
  const orderBy = [{ created_at: 'desc' }, { id: 'desc' }];
  if (query.page !== undefined) {
    const page = query.page;
    const [data, total] = await Promise.all([
      findMany({ where, orderBy, skip: (page - 1) * limit, take: limit }),
      count({ where }),
    ]);
    return {
      data,
      meta: { total, page, limit, hasMore: page * limit < total },
    };
  }
  const cursor = decodeCreatedAtCursor(query.after);
  const [rows, total] = await Promise.all([
    findMany({
      where,
      orderBy,
      ...createdAtCursorArgs(cursor),
      take: limit + 1,
    }),
    count({ where }),
  ]);
  return toCursorPage(rows, limit, total);
}

export function listCommunicationTemplatePage(
  prisma: PrismaService,
  tenantId: string,
  query: CommunicationPageQuery,
) {
  const model = prisma.communication_templates;
  const where: Prisma.communication_templatesWhereInput = {
    tenant_id: tenantId,
  };
  return listPage(
    (args) =>
      model.findMany(
        // prisma-scan-allow-unbounded: listPage owns the <=100 take in args.
        args as Prisma.communication_templatesFindManyArgs,
      ),
    (args) => model.count(args as Prisma.communication_templatesCountArgs),
    where,
    query,
  );
}

export function listMessageApprovalPage(
  prisma: PrismaService,
  tenantId: string,
  status: string,
  query: CommunicationPageQuery,
) {
  const model = prisma.message_approvals;
  const where: Prisma.message_approvalsWhereInput = {
    tenant_id: tenantId,
    status,
  };
  return listPage(
    (args) =>
      model.findMany(
        // prisma-scan-allow-unbounded: listPage owns the <=100 take in args.
        args as Prisma.message_approvalsFindManyArgs,
      ),
    (args) => model.count(args as Prisma.message_approvalsCountArgs),
    where,
    query,
  );
}
