import { Prisma } from '@prisma/client';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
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
  additionalWhere?: Prisma.communication_templatesWhereInput,
) {
  const model = prisma.communication_templates;
  const where: Prisma.communication_templatesWhereInput = {
    tenant_id: tenantId,
    ...(additionalWhere ? { AND: [additionalWhere] } : {}),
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

export type MessageApprovalListRow = Prisma.message_approvalsGetPayload<
  Record<string, never>
> & {
  _template_body: string | null;
  _template_subject: string | null;
};

function approvalOrganizationSql(
  scope: ActorOrganizationScope,
  alias: 'template' | 'cursor_template',
) {
  if (scope.tenantWide) return Prisma.empty;
  if (scope.organizationIds.length === 0) return Prisma.sql`AND FALSE`;
  return alias === 'template'
    ? Prisma.sql`AND template.organization_id IN (${Prisma.join(scope.organizationIds)})`
    : Prisma.sql`AND cursor_template.organization_id IN (${Prisma.join(scope.organizationIds)})`;
}

/**
 * Approval visibility is inherited from the referenced template. The Prisma
 * model intentionally has only the scalar FK, so this join must happen before
 * LIMIT/OFFSET; filtering a hydrated page would leak totals and skip visible
 * work in a two-school tenant.
 */
export async function listMessageApprovalPage(
  prisma: PrismaService,
  tenantId: string,
  status: string,
  query: CommunicationPageQuery,
  scope: ActorOrganizationScope,
) {
  const limit = Math.min(Math.max(1, query.limit ?? 100), 100);
  const organizationSql = approvalOrganizationSql(scope, 'template');
  const count = () =>
    prisma.$queryRaw<Array<{ total: bigint | number }>>(Prisma.sql`
      SELECT COUNT(*)::bigint AS total
        FROM public.message_approvals AS approval
        JOIN public.communication_templates AS template
          ON template.id = approval.message_id
         AND template.tenant_id = approval.tenant_id
       WHERE approval.tenant_id = ${tenantId}::uuid
         AND template.tenant_id = ${tenantId}::uuid
         AND approval.status = ${status}
         ${organizationSql}
    `);

  if (query.page !== undefined) {
    const offset = (query.page - 1) * limit;
    const [data, totals] = await Promise.all([
      prisma.$queryRaw<MessageApprovalListRow[]>(Prisma.sql`
        SELECT approval.*,
               template.body_template AS "_template_body",
               template.template_name AS "_template_subject"
          FROM public.message_approvals AS approval
          JOIN public.communication_templates AS template
            ON template.id = approval.message_id
           AND template.tenant_id = approval.tenant_id
         WHERE approval.tenant_id = ${tenantId}::uuid
           AND template.tenant_id = ${tenantId}::uuid
           AND approval.status = ${status}
           ${organizationSql}
         ORDER BY approval.created_at DESC NULLS LAST, approval.id DESC
         OFFSET ${offset} LIMIT ${limit}
      `),
      count(),
    ]);
    const total = Number(totals[0]?.total ?? 0);
    return {
      data,
      meta: {
        total,
        page: query.page,
        limit,
        hasMore: query.page * limit < total,
      },
    };
  }

  const cursor = decodeCreatedAtCursor(query.after);
  const cursorComparison = cursor?.inclusive
    ? Prisma.sql`(
        (cursor_row.created_at IS NULL
          AND approval.created_at IS NULL
          AND approval.id <= cursor_row.id)
        OR (cursor_row.created_at IS NOT NULL AND (
          approval.created_at IS NULL
          OR (approval.created_at, approval.id)
             <= (cursor_row.created_at, cursor_row.id)
        ))
      )`
    : Prisma.sql`(
        (cursor_row.created_at IS NULL
          AND approval.created_at IS NULL
          AND approval.id < cursor_row.id)
        OR (cursor_row.created_at IS NOT NULL AND (
          approval.created_at IS NULL
          OR (approval.created_at, approval.id)
             < (cursor_row.created_at, cursor_row.id)
        ))
      )`;
  const cursorOrganizationSql = approvalOrganizationSql(
    scope,
    'cursor_template',
  );
  const cursorSql = cursor
    ? Prisma.sql`AND EXISTS (
        SELECT 1
          FROM public.message_approvals AS cursor_row
          JOIN public.communication_templates AS cursor_template
            ON cursor_template.id = cursor_row.message_id
           AND cursor_template.tenant_id = cursor_row.tenant_id
         WHERE cursor_row.id = ${cursor.id}::uuid
           AND cursor_row.tenant_id = ${tenantId}::uuid
           AND cursor_template.tenant_id = ${tenantId}::uuid
           AND cursor_row.status = ${status}
           ${cursorOrganizationSql}
           AND ${cursorComparison}
      )`
    : Prisma.empty;
  const [rows, totals] = await Promise.all([
    prisma.$queryRaw<MessageApprovalListRow[]>(Prisma.sql`
      SELECT approval.*,
             template.body_template AS "_template_body",
             template.template_name AS "_template_subject"
        FROM public.message_approvals AS approval
        JOIN public.communication_templates AS template
          ON template.id = approval.message_id
         AND template.tenant_id = approval.tenant_id
       WHERE approval.tenant_id = ${tenantId}::uuid
         AND template.tenant_id = ${tenantId}::uuid
         AND approval.status = ${status}
         ${organizationSql}
         ${cursorSql}
       ORDER BY approval.created_at DESC NULLS LAST, approval.id DESC
       LIMIT ${limit + 1}
    `),
    count(),
  ]);
  return toCursorPage(rows, limit, Number(totals[0]?.total ?? 0));
}
