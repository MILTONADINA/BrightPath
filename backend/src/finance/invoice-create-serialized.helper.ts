import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { deriveInvoiceBalance } from '../financial/invoice-balance.helper';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import { CreateInvoiceWithItemsDto } from './dto/create-invoice.dto';
import {
  assertInvoiceFksInTenant,
  findExistingFinanceInvoice,
} from './invoice-idempotency.helper';
import { lockInvoiceCreate } from './invoice-create-lock.helper';
import { validateInvoiceCreate } from './invoice-create.guard';
import { deriveInvoiceTotals } from './invoice-totals';

/** Full /finance invoice create with a DB lock around dedup + insert. */
export async function createFinanceInvoiceSerialized(
  prisma: PrismaService,
  userId: string,
  data: CreateInvoiceWithItemsDto,
) {
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!user?.tenant_id) {
    throw new DomainException(
      ErrorCode.TENANT_NOT_FOUND,
      'User does not have a tenant assigned',
    );
  }
  const tenantId = user.tenant_id;
  const {
    items,
    academic_year_id,
    student_id,
    client_request_id,
    ...invoiceData
  } = data;
  const student = await prisma.students.findFirst({
    where: { id: student_id, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  if (!student) {
    throw new DomainException(
      ErrorCode.STUDENT_NOT_FOUND,
      'Student not found in your tenant',
    );
  }
  validateInvoiceCreate(items, invoiceData.status);
  const { subtotal, discount_amount, total_amount } = deriveInvoiceTotals(
    items,
    invoiceData.subtotal,
    invoiceData.discount_amount,
    invoiceData.total_amount,
  );
  await assertInvoiceFksInTenant(
    prisma,
    tenantId,
    academic_year_id,
    invoiceData.term_id,
    items,
  );
  const currency = await resolveTenantCurrency(prisma, tenantId);
  const dueDate = new Date(invoiceData.due_date);

  return prisma.$transaction(async (tx) => {
    await lockInvoiceCreate(tx, {
      tenantId,
      clientRequestId: client_request_id,
      studentId: student_id,
      academicYearId: academic_year_id,
      termId: invoiceData.term_id,
      dueDate,
      totalAmount: total_amount,
      lines: (items ?? []).map((item) => ({
        description: item.description,
        feeStructureId: item.fee_profile_id ?? null,
        amount: item.amount,
        quantity: item.quantity ?? 1,
        unitPrice: item.unit_price ?? item.amount,
      })),
    });
    const existing = await findExistingFinanceInvoice(
      tx as unknown as PrismaService,
      tenantId,
      {
        clientRequestId: client_request_id,
        studentId: student_id,
        totalAmount: total_amount,
        dueDate,
      },
    );
    if (existing) return existing;

    return tx.invoices.create({
      data: {
        ...(client_request_id ? { id: client_request_id } : {}),
        ...invoiceData,
        subtotal,
        discount_amount,
        total_amount,
        currency,
        balance: deriveInvoiceBalance(total_amount),
        issue_date: new Date(invoiceData.issue_date),
        due_date: dueDate,
        academic_year_id,
        student_id,
        created_by: userId,
        tenant_id: tenantId,
        invoiceItems:
          items && Array.isArray(items)
            ? {
                create: items.map((item) => ({
                  tenant_id: tenantId,
                  description: item.description,
                  amount: item.amount,
                  fee_structure_id: item.fee_profile_id,
                  quantity: item.quantity || 1,
                  unit_price: item.unit_price || item.amount,
                })),
              }
            : undefined,
      },
      include: { invoiceItems: true },
    });
  });
}
