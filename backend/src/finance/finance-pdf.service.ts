import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SUBSCRIPTION_INVOICES_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  invoiceOrganizationWhere,
  paymentOrganizationWhere,
} from './finance-organization-scope.helper';
import {
  financePdfDataUrl,
  financePdfTenantId,
  renderFinancePdf,
} from './finance-pdf-render.helper';
import {
  displayMoney,
  displayPlatformMoney,
  pdfMoneyValue,
  schoolInvoicePdfAmounts,
  subscriptionInvoicePdfAmounts,
} from './finance-pdf-money.helper';

@Injectable()
export class FinancePdfService {
  constructor(private readonly prisma: PrismaService) {}

  async invoicePdf(
    userId: string,
    invoiceId: string,
    studentId?: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const t = await financePdfTenantId(this.prisma, userId);
    if (!t) return null;
    // studentId is supplied by the parent/student-scoped route; the
    // ParentChildGuard only proves the caller is linked to that student, so we
    // MUST also bind the invoice to it here — otherwise a linked parent could
    // pass another family's invoiceId (same tenant) and download it.
    const inv = await this.prisma.invoices.findFirst({
      where: {
        id: invoiceId,
        tenant_id: t,
        deleted_at: null,
        ...(studentId ? { student_id: studentId } : {}),
        ...invoiceOrganizationWhere(actorScope),
      },
      include: {
        invoiceItems: true,
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
      },
    });
    if (!inv) return null;
    const amounts = schoolInvoicePdfAmounts(inv);
    const buf = await renderFinancePdf((doc) => {
      doc.fontSize(20).text('INVOICE', { align: 'center' });
      doc.moveDown();
      doc.fontSize(11);
      doc.text(`Invoice #: ${inv.invoice_number}`);
      if (inv.students) {
        doc.text(
          `Student: ${inv.students.first_name} ${inv.students.last_name} (${inv.students.admission_number})`,
        );
      }
      doc.text(`Status: ${inv.status}`);
      doc.text(`Due: ${inv.due_date?.toISOString().slice(0, 10) ?? ''}`);
      doc.moveDown();
      for (const it of inv.invoiceItems ?? []) {
        doc.text(
          `${it.description}  —  ${displayMoney(
            inv.currency,
            pdfMoneyValue(it.amount),
          )}`,
        );
      }
      doc.moveDown();
      doc.text(`Subtotal: ${displayMoney(inv.currency, amounts.subtotal)}`);
      doc.text(`Discount: ${displayMoney(inv.currency, amounts.discount)}`);
      doc
        .fontSize(13)
        .text(`Total: ${displayMoney(inv.currency, amounts.total)}`);
      doc.text(`Paid: ${displayMoney(inv.currency, amounts.paid)}`);
      doc.text(`Balance: ${displayMoney(inv.currency, amounts.balance)}`);
    });
    return financePdfDataUrl(buf);
  }

  async subscriptionInvoicePdf(
    userId: string,
    invoiceId: string,
    targetTenantId?: string,
  ) {
    const t = targetTenantId ?? (await financePdfTenantId(this.prisma, userId));
    if (!t) return null;
    // INV-CONTRACT-008: `plan_instance_id` exists only in the unapplied
    // 20260817015000, so the unprojected read 42703'd and an owner could never
    // download a receipt for money already paid.
    const inv = await this.prisma.subscription_invoices.findFirst({
      where: { id: invoiceId, tenant_id: t },
      omit: SUBSCRIPTION_INVOICES_UNAPPLIED_OMIT,
    });
    if (!inv) return null;
    const amounts = subscriptionInvoicePdfAmounts(inv);
    const buf = await renderFinancePdf((doc) => {
      doc.fontSize(20).text('SUBSCRIPTION INVOICE', { align: 'center' });
      doc.moveDown();
      doc.fontSize(11);
      doc.text(`Invoice #: ${inv.invoice_number}`);
      doc.text(`Status: ${inv.status ?? 'pending'}`);
      doc.text(
        `Billing period: ${inv.billing_period_start.toISOString().slice(0, 10)} — ${inv.billing_period_end.toISOString().slice(0, 10)}`,
      );
      doc.text(`Due: ${inv.due_date.toISOString().slice(0, 10)}`);
      doc.moveDown();
      for (const it of amounts.items) {
        const label =
          typeof it.description === 'string' ? it.description : 'Item';
        doc.text(
          `${label}  —  ${displayPlatformMoney(
            inv.currency,
            pdfMoneyValue(it.amount),
          )}`,
        );
      }
      doc.moveDown();
      doc
        .fontSize(13)
        .text(
          `Subtotal: ${displayPlatformMoney(inv.currency, amounts.subtotal)}`,
        );
      doc.text(`Tax: ${displayPlatformMoney(inv.currency, amounts.tax)}`);
      doc.text(`Total: ${displayPlatformMoney(inv.currency, amounts.total)}`);
    });
    return financePdfDataUrl(buf);
  }

  async receiptPdf(
    userId: string,
    paymentId: string,
    actorScope?: ActorOrganizationScope,
    studentId?: string,
  ) {
    const t = await financePdfTenantId(this.prisma, userId);
    if (!t) return null;
    const pay = await this.prisma.payments.findFirst({
      where: {
        id: paymentId,
        tenant_id: t,
        deleted_at: null,
        ...(studentId
          ? {
              student_id: studentId,
              invoices: { is: { tenant_id: t, student_id: studentId } },
            }
          : {}),
        ...paymentOrganizationWhere(actorScope),
      },
      include: {
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
      },
    });
    if (!pay) return null;
    const buf = await renderFinancePdf((doc) => {
      doc.fontSize(20).text('PAYMENT RECEIPT', { align: 'center' });
      doc.moveDown();
      doc.fontSize(11);
      doc.text(`Receipt #: ${pay.receipt_number}`);
      if (pay.students) {
        doc.text(
          `Student: ${pay.students.first_name} ${pay.students.last_name} (${pay.students.admission_number})`,
        );
      }
      doc.text(`Method: ${pay.payment_method}`);
      doc.text(`Status: ${pay.status}`);
      doc.text(`Date: ${pay.payment_date?.toISOString().slice(0, 10) ?? ''}`);
      doc.moveDown();
      const amount = pdfMoneyValue(pay.amount);
      doc.fontSize(15).text(`Amount: ${displayMoney(pay.currency, amount)}`);
    });
    return financePdfDataUrl(buf);
  }
}
