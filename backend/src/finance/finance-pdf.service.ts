import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { PrismaService } from '../prisma/prisma.service';
import {
  DEFAULT_CURRENCY,
  PLATFORM_DEFAULT_CURRENCY,
} from './currency-default';
import { SUBSCRIPTION_INVOICES_UNAPPLIED_OMIT } from '../common/pending-schema.helper';

const money = (v: unknown) => Number(v ?? 0).toFixed(2);

/**
 * A printed amount without its unit is not a statement of what is owed.
 *
 * SCHOOL invoices/receipts default to KES (invoices.currency / payments.currency
 * are `String? @default("KES")`). PLATFORM subscription invoices are a
 * different model with a USD default — using that constant here would misstate
 * a Kenyan parent's fees by ~130x, which is the exact bug currency-default.ts
 * was written to document.
 */
const withUnit = (currency: string | null | undefined, v: unknown) =>
  `${currency ?? DEFAULT_CURRENCY} ${money(v)}`;

/**
 * Invoice / receipt PDF generation via pdfkit. Returns a base64 data-url (no
 * object storage is wired up) the client can open or download. Tenant-scoped.
 */
@Injectable()
export class FinancePdfService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  private render(write: (doc: PDFKit.PDFDocument) => void): Promise<Buffer> {
    return new Promise<Buffer>((resolve, reject) => {
      try {
        const doc = new PDFDocument({ margin: 50 });
        const chunks: Buffer[] = [];
        doc.on('data', (c: Buffer) => chunks.push(c));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        write(doc);
        doc.end();
      } catch (e) {
        reject(e instanceof Error ? e : new Error('PDF generation failed'));
      }
    });
  }

  private dataUrl(buf: Buffer): { url: string } {
    return { url: `data:application/pdf;base64,${buf.toString('base64')}` };
  }

  async invoicePdf(userId: string, invoiceId: string, studentId?: string) {
    const t = await this.tenant(userId);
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
      },
      include: {
        invoiceItems: true,
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
      },
    });
    if (!inv) return null;
    const buf = await this.render((doc) => {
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
        doc.text(`${it.description}  —  ${withUnit(inv.currency, it.amount)}`);
      }
      doc.moveDown();
      doc
        .fontSize(13)
        .text(`Total: ${withUnit(inv.currency, inv.total_amount)}`);
      doc.text(`Paid: ${withUnit(inv.currency, inv.amount_paid)}`);
      doc.text(
        `Balance: ${withUnit(
          inv.currency,
          Number(inv.total_amount) - Number(inv.amount_paid),
        )}`,
      );
    });
    return this.dataUrl(buf);
  }

  async subscriptionInvoicePdf(userId: string, invoiceId: string) {
    const t = await this.tenant(userId);
    if (!t) return null;
    // INV-CONTRACT-008: `plan_instance_id` exists only in the unapplied
    // 20260817015000, so the unprojected read 42703'd and an owner could never
    // download a receipt for money already paid.
    const inv = await this.prisma.subscription_invoices.findFirst({
      where: { id: invoiceId, tenant_id: t },
      omit: SUBSCRIPTION_INVOICES_UNAPPLIED_OMIT,
    });
    if (!inv) return null;
    const items = Array.isArray(inv.line_items)
      ? (inv.line_items as Array<{ description?: unknown; amount?: unknown }>)
      : [];
    const buf = await this.render((doc) => {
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
      for (const it of items) {
        const label =
          typeof it.description === 'string' ? it.description : 'Item';
        doc.text(`${label}  —  ${money(it.amount)}`);
      }
      doc.moveDown();
      doc.fontSize(13).text(`Subtotal: ${money(inv.amount)}`);
      doc.text(`Tax: ${money(inv.tax_amount)}`);
      doc.text(
        `Total: ${inv.currency ?? PLATFORM_DEFAULT_CURRENCY} ${money(inv.total_amount)}`,
      );
    });
    return this.dataUrl(buf);
  }

  async receiptPdf(userId: string, paymentId: string) {
    const t = await this.tenant(userId);
    if (!t) return null;
    const pay = await this.prisma.payments.findFirst({
      where: { id: paymentId, tenant_id: t, deleted_at: null },
      include: {
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
      },
    });
    if (!pay) return null;
    const buf = await this.render((doc) => {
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
      doc.fontSize(15).text(`Amount: ${withUnit(pay.currency, pay.amount)}`);
    });
    return this.dataUrl(buf);
  }
}
