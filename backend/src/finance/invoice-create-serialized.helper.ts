import { ConflictException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { deriveInvoiceBalance } from '../financial/invoice-balance.helper';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import { CreateInvoiceWithItemsDto } from './dto/create-invoice.dto';
import { assertInvoiceFksInTenant } from './invoice-idempotency.helper';
import {
  invoiceCreateLockKey,
  lockInvoiceCreate,
  type InvoiceCreateIdentity,
} from './invoice-create-lock.helper';
import { validateInvoiceCreate } from './invoice-create.guard';
import { deriveInvoiceTotals } from './invoice-totals';

const RECENT_REPLAY_WINDOW_MS = 10 * 60 * 1000;

type ReplayCandidate = {
  student_id: string;
  academic_year_id: string;
  term_id: string | null;
  due_date: Date;
  total_amount: unknown;
  invoiceItems: Array<{
    description: string;
    fee_structure_id: string | null;
    amount: unknown;
    quantity: unknown;
    unit_price: unknown;
  }>;
};

function payloadKey(tenantId: string, row: ReplayCandidate): string {
  return invoiceCreateLockKey({
    tenantId,
    studentId: row.student_id,
    academicYearId: row.academic_year_id,
    termId: row.term_id,
    dueDate: row.due_date,
    totalAmount: row.total_amount,
    lines: row.invoiceItems.map((item) => ({
      description: item.description,
      feeStructureId: item.fee_structure_id,
      amount: item.amount,
      quantity: item.quantity,
      unitPrice: item.unit_price,
    })),
  });
}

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
  const identity: InvoiceCreateIdentity = {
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
  };
  const expectedPayloadKey = invoiceCreateLockKey({
    ...identity,
    clientRequestId: undefined,
  });

  return prisma.$transaction(async (tx) => {
    await lockInvoiceCreate(tx, identity);
    const candidates = client_request_id
      ? await tx.invoices.findMany({
          where: { id: client_request_id, tenant_id: tenantId },
          include: { invoiceItems: true },
          take: 1,
        })
      : await tx.invoices.findMany({
          where: {
            tenant_id: tenantId,
            student_id,
            academic_year_id,
            term_id: invoiceData.term_id ?? null,
            total_amount,
            due_date: dueDate,
            status: 'pending',
            deleted_at: null,
            created_at: {
              gte: new Date(Date.now() - RECENT_REPLAY_WINDOW_MS),
            },
          },
          include: { invoiceItems: true },
          orderBy: { created_at: 'desc' },
          take: 100,
        });
    const existing = candidates.find(
      (candidate) =>
        payloadKey(tenantId, candidate as ReplayCandidate) ===
        expectedPayloadKey,
    );
    if (client_request_id && candidates.length > 0 && !existing) {
      throw new ConflictException(
        'client_request_id was already used for a different invoice payload',
      );
    }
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
