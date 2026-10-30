import { Prisma } from '@prisma/client';
import { assertSafeIdentifier } from '../common/safe-sql-identifier.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { paymentOrganizationSql } from './finance-organization-scope.helper';
import { paymentRelationPoisonExistsSql } from './finance-relation-integrity-preflight.helper';

type QueryClient = Pick<Prisma.TransactionClient, '$queryRaw'>;

export interface PaymentExportGenerationArgs {
  tenantId: string;
  studentId?: string;
  invoiceId?: string;
  status?: string;
  method?: string;
  createdAt?: Prisma.DateTimeFilter;
  paymentDate?: Prisma.DateTimeFilter;
  /**
   * Required key: `undefined` means tenant-wide inside `tenantId`, so a caller
   * must state that explicitly instead of omitting the scope by accident.
   */
  actorScope: ActorOrganizationScope | undefined;
}

const PAYMENT_ALIASES = ['p', 'integrity_base_payment'] as const;
const PAYMENT_DATE_COLUMNS = ['payment_date', 'created_at'] as const;

const listSql = (value: string) =>
  Prisma.join(value.split(',').map((token) => Prisma.sql`${token}`));

/** `alias.column` as raw SQL; both parts pass the shared identifier guard. */
const qualifiedColumnSql = (alias: string, column: string) =>
  Prisma.raw(
    `${assertSafeIdentifier(alias, 'payment alias', { allowed: PAYMENT_ALIASES })}.${assertSafeIdentifier(column, 'payment column', { allowed: PAYMENT_DATE_COLUMNS })}`,
  );

function paymentValueFilterSql(args: PaymentExportGenerationArgs) {
  const date = args.paymentDate ?? args.createdAt;
  const gte = date?.gte as Date | undefined;
  const lt = date?.lt as Date | undefined;
  const lte = date?.lte as Date | undefined;
  const column = args.paymentDate ? 'payment_date' : 'created_at';
  return Prisma.sql`
    ${args.studentId ? Prisma.sql`AND p.student_id = ${args.studentId}::uuid` : Prisma.empty}
    ${args.invoiceId ? Prisma.sql`AND p.invoice_id = ${args.invoiceId}::uuid` : Prisma.empty}
    ${args.status ? Prisma.sql`AND p.status IN (${listSql(args.status)})` : Prisma.empty}
    ${args.method ? Prisma.sql`AND p.payment_method IN (${listSql(args.method)})` : Prisma.empty}
    ${gte ? Prisma.sql`AND ${qualifiedColumnSql('p', column)} >= ${gte}` : Prisma.empty}
    ${lt ? Prisma.sql`AND ${qualifiedColumnSql('p', column)} < ${lt}` : Prisma.empty}
    ${lte ? Prisma.sql`AND ${qualifiedColumnSql('p', column)} <= ${lte}` : Prisma.empty}
  `;
}

function paymentRelationFilterSql(args: PaymentExportGenerationArgs) {
  const date = args.paymentDate ?? args.createdAt;
  const gte = date?.gte as Date | undefined;
  const lt = date?.lt as Date | undefined;
  const lte = date?.lte as Date | undefined;
  const column = args.paymentDate ? 'payment_date' : 'created_at';
  return Prisma.sql`
    ${args.studentId ? Prisma.sql`AND integrity_base_payment.student_id = ${args.studentId}::uuid` : Prisma.empty}
    ${args.invoiceId ? Prisma.sql`AND integrity_base_payment.invoice_id = ${args.invoiceId}::uuid` : Prisma.empty}
    ${args.status ? Prisma.sql`AND integrity_base_payment.status IN (${listSql(args.status)})` : Prisma.empty}
    ${args.method ? Prisma.sql`AND integrity_base_payment.payment_method IN (${listSql(args.method)})` : Prisma.empty}
    ${gte ? Prisma.sql`AND ${qualifiedColumnSql('integrity_base_payment', column)} >= ${gte}` : Prisma.empty}
    ${lt ? Prisma.sql`AND ${qualifiedColumnSql('integrity_base_payment', column)} < ${lt}` : Prisma.empty}
    ${lte ? Prisma.sql`AND ${qualifiedColumnSql('integrity_base_payment', column)} <= ${lte}` : Prisma.empty}
  `;
}

function paymentExportFilterSql(args: PaymentExportGenerationArgs) {
  return Prisma.sql`
    p.tenant_id = ${args.tenantId}::uuid
    AND p.deleted_at IS NULL
    ${paymentOrganizationSql(args.actorScope, args.tenantId)}
    ${paymentValueFilterSql(args)}
  `;
}

/** Fingerprint every payment/export value without materializing rows in Node. */
export async function paymentExportGeneration(
  tx: QueryClient,
  args: PaymentExportGenerationArgs,
): Promise<string> {
  const rows = await tx.$queryRaw<
    Array<{ generation: string; poisoned_invoice_relation: boolean }>
  >(Prisma.sql`
    SELECT md5(COALESCE(string_agg(
      jsonb_build_array(
        p.id, p.receipt_number, p.student_id, p.invoice_id, p.guardian_id,
        p.amount::text, p.payment_method, p.payment_reference,
        p.phone_number, p.payment_date::text, p.processed_by, p.status,
        p.notes, p.metadata, p.created_at::text, p.updated_at::text,
        p.currency, p.organization_id, p.deleted_at::text,
        export_student.id, export_student.first_name, export_student.last_name,
        export_student.admission_number, export_profile.full_name,
        export_invoice.id, export_invoice.tenant_id,
        export_invoice.invoice_number, export_invoice.student_id,
        export_invoice.academic_year_id, export_invoice.term_id,
        export_invoice.issue_date::text, export_invoice.due_date::text,
        export_invoice.subtotal::text, export_invoice.discount_amount::text,
        export_invoice.total_amount::text, export_invoice.amount_paid::text,
        export_invoice.balance::text, export_invoice.status,
        export_invoice.notes, export_invoice.created_by,
        export_invoice.created_at::text, export_invoice.updated_at::text,
        export_invoice.organization_id, export_invoice.issued_date::text,
        export_invoice.currency, export_invoice.deleted_at::text
      )::text,
      E'\n' ORDER BY ${qualifiedColumnSql('p', args.paymentDate ? 'payment_date' : 'created_at')} DESC, p.id DESC
    ), '')) AS generation,
    ${paymentRelationPoisonExistsSql(
      args.tenantId,
      paymentRelationFilterSql(args),
      args.actorScope,
    )} AS poisoned_invoice_relation
    FROM payments p
    LEFT JOIN students export_student
      ON export_student.id = p.student_id
      AND export_student.tenant_id = p.tenant_id
    LEFT JOIN profiles export_profile
      ON export_profile.id = export_student.profile_id
      AND export_profile.tenant_id = p.tenant_id
    LEFT JOIN invoices export_invoice
      ON export_invoice.id = p.invoice_id
      AND export_invoice.tenant_id = p.tenant_id
    WHERE ${paymentExportFilterSql(args)}
  `);
  if (rows[0]?.poisoned_invoice_relation) {
    throw new DomainException(
      ErrorCode.INTERNAL_ERROR,
      'Payment invoice relation ownership could not be established',
    );
  }
  return rows[0]?.generation ?? 'd41d8cd98f00b204e9800998ecf8427e';
}

/** Interactive payment pages and exports emit the same filtered row shape. */
export const paymentListGeneration = paymentExportGeneration;
