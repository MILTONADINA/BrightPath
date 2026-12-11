import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceOrganizationSql } from './finance-organization-scope.helper';
import { invoiceRelationPoisonExistsSql } from './finance-relation-integrity-preflight.helper';
import { invoiceListRelationIntegrityFailure } from './invoice-list-relation-identity.helper';
import {
  invoiceNetAllocationSql,
  invoiceLedgerStatusSql,
} from './invoice-ledger-projection.helper';

type QueryClient = Pick<Prisma.TransactionClient, '$queryRaw'>;

export interface InvoiceListGenerationArgs {
  tenantId: string;
  studentId?: string;
  allowedStudentIds?: string[];
  status?: string;
  termId?: string;
  issueDate?: { gte?: Date; lte?: Date };
  actorScope?: ActorOrganizationScope;
}

const listSql = (value: string) =>
  Prisma.join(value.split(',').map((token) => Prisma.sql`${token}`));

const uuidListSql = (values: string[]) =>
  Prisma.join(values.map((value) => Prisma.sql`${value}::uuid`));

/** Fingerprint every invoice, relation, and item value emitted by the list. */
export async function invoiceListGeneration(
  tx: QueryClient,
  args: InvoiceListGenerationArgs,
): Promise<string> {
  const relationFilter = Prisma.sql`
    ${args.studentId ? Prisma.sql`AND integrity_base_invoice.student_id::text = ${args.studentId}` : Prisma.empty}
    ${args.allowedStudentIds ? Prisma.sql`AND integrity_base_invoice.student_id IN (${uuidListSql(args.allowedStudentIds)})` : Prisma.empty}
    ${args.status ? Prisma.sql`AND (integrity_base_invoice.status IN (${listSql(args.status)}) OR ${invoiceLedgerStatusSql(Prisma.sql`integrity_base_invoice`)} IN (${listSql(args.status)}))` : Prisma.empty}
    ${args.termId ? Prisma.sql`AND integrity_base_invoice.term_id = ${args.termId}::uuid` : Prisma.empty}
    ${args.issueDate?.gte ? Prisma.sql`AND integrity_base_invoice.issue_date >= ${args.issueDate.gte}` : Prisma.empty}
    ${args.issueDate?.lte ? Prisma.sql`AND integrity_base_invoice.issue_date <= ${args.issueDate.lte}` : Prisma.empty}
  `;
  const rows = await tx.$queryRaw<
    Array<{ generation: string; poisoned_relation: boolean }>
  >(Prisma.sql`
    SELECT md5(COALESCE(string_agg(
      jsonb_build_array(
        i.id, i.tenant_id, i.invoice_number, i.student_id,
        i.academic_year_id, i.term_id, i.issue_date::text, i.due_date::text,
        i.subtotal::text, i.discount_amount::text, i.total_amount::text,
        i.amount_paid::text, i.balance::text, i.status, i.notes,
        (${invoiceNetAllocationSql(Prisma.sql`i`)})::text,
        i.created_by, i.created_at::text, i.updated_at::text,
        i.organization_id, i.issued_date::text, i.currency, i.deleted_at::text,
        list_student.id, list_student.first_name, list_student.last_name,
        list_student.admission_number, list_profile.full_name,
        list_term.id, list_term.name,
        list_year.id, list_year.name,
        COALESCE(list_items.rows, '[]'::jsonb)
      )::text,
      E'\n' ORDER BY i.created_at DESC, i.id DESC
    ), '')) AS generation,
    ${invoiceRelationPoisonExistsSql(
      args.tenantId,
      relationFilter,
      args.actorScope,
    )} AS poisoned_relation
    FROM invoices i
    JOIN students list_student
      ON list_student.id = i.student_id
      AND list_student.tenant_id = i.tenant_id
    LEFT JOIN profiles list_profile
      ON list_profile.id = list_student.profile_id
      AND list_profile.tenant_id = i.tenant_id
    JOIN academic_years list_year
      ON list_year.id = i.academic_year_id
      AND list_year.tenant_id = i.tenant_id
    LEFT JOIN terms list_term
      ON list_term.id = i.term_id
      AND list_term.tenant_id = i.tenant_id
    LEFT JOIN LATERAL (
      SELECT jsonb_agg(
        jsonb_build_array(
          item.id, item.tenant_id, item.invoice_id, item.fee_structure_id,
          item.description, COALESCE(item.quantity, 1), item.unit_price::text,
          item.amount::text, item.created_at::text
        ) ORDER BY item.id
      ) AS rows
      FROM invoice_items item
      WHERE item.invoice_id = i.id
        AND item.tenant_id = i.tenant_id
    ) list_items ON TRUE
    WHERE i.tenant_id = ${args.tenantId}::uuid
      AND i.deleted_at IS NULL
      ${invoiceOrganizationSql(args.actorScope, args.tenantId)}
      ${args.studentId ? Prisma.sql`AND i.student_id::text = ${args.studentId}` : Prisma.empty}
      ${args.allowedStudentIds ? Prisma.sql`AND i.student_id IN (${uuidListSql(args.allowedStudentIds)})` : Prisma.empty}
      ${args.status ? Prisma.sql`AND ${invoiceLedgerStatusSql(Prisma.sql`i`)} IN (${listSql(args.status)})` : Prisma.empty}
      ${args.termId ? Prisma.sql`AND i.term_id = ${args.termId}::uuid` : Prisma.empty}
      ${args.issueDate?.gte ? Prisma.sql`AND i.issue_date >= ${args.issueDate.gte}` : Prisma.empty}
      ${args.issueDate?.lte ? Prisma.sql`AND i.issue_date <= ${args.issueDate.lte}` : Prisma.empty}
  `);
  if (rows[0]?.poisoned_relation) {
    invoiceListRelationIntegrityFailure();
  }
  return rows[0]?.generation ?? 'd41d8cd98f00b204e9800998ecf8427e';
}
