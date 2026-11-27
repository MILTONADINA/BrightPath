import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import PDFDocument from 'pdfkit';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePaymentMethodDto } from './dto/create-payment-method.dto';
import { PaymentMethodRecord } from './organization-billing-read.service';
import { requireExplicitCurrency } from '../finance/currency-default';
import { SUBSCRIPTION_INVOICES_UNAPPLIED_OMIT } from '../common/pending-schema.helper';

export const formatOrganizationBillingMoney = (value: unknown): string =>
  new Prisma.Decimal((value ?? 0) as Prisma.Decimal.Value).toFixed(2);
const iso = (d: Date | null | undefined): string => d?.toISOString() ?? '';

/**
 * Write-side of the caller tenant's SaaS billing surfaces: adding a saved
 * payment method and generating a subscription-invoice PDF (returned as a
 * base64 data-url — no object storage is wired up, mirroring FinancePdfService).
 *
 * The tenant is ALWAYS resolved server-side from the JWT (userId →
 * profiles.tenant_id, JWT tenant_id fallback); a tenant-less caller cannot own
 * a resource, so writes/downloads 404 rather than fabricating one.
 */
@Injectable()
export class OrganizationBillingWriteService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(
    userId: string,
    jwtTenantId?: string,
  ): Promise<string | null> {
    if (jwtTenantId) return jwtTenantId;
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? null;
  }

  /** Add a saved payment method for the caller tenant. */
  async createPaymentMethod(
    userId: string,
    dto: CreatePaymentMethodDto,
    jwtTenantId?: string,
  ): Promise<PaymentMethodRecord> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId) throw new NotFoundException('Tenant not found');
    const makeDefault = dto.is_default ?? false;
    const row = await this.prisma.$transaction(async (tx) => {
      if (makeDefault) {
        await tx.tenant_payment_methods.updateMany({
          where: { tenant_id: tenantId, deleted_at: null, is_default: true },
          data: { is_default: false },
        });
      }
      return tx.tenant_payment_methods.create({
        data: {
          tenant_id: tenantId,
          type: dto.type,
          is_default: makeDefault,
          last_four: dto.last_four ?? null,
          brand: dto.brand ?? null,
          expiry_month: dto.expiry_month ?? null,
          expiry_year: dto.expiry_year ?? null,
        },
      });
    });
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      type: row.type,
      is_default: row.is_default,
      ...(row.last_four ? { last_four: row.last_four } : {}),
      ...(row.brand ? { brand: row.brand } : {}),
      ...(row.expiry_month != null ? { expiry_month: row.expiry_month } : {}),
      ...(row.expiry_year != null ? { expiry_year: row.expiry_year } : {}),
      created_at: iso(row.created_at),
    };
  }

  /**
   * Generate a subscription-invoice PDF for the caller tenant and return it as a
   * base64 data-url ({ url }). Re-asserts tenant ownership; 404s when the invoice
   * is not the caller tenant's (or no tenant resolves).
   */
  async invoiceDownloadUrl(
    userId: string,
    invoiceId: string,
    jwtTenantId?: string,
  ): Promise<{ url: string }> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId) throw new NotFoundException('Invoice not found');
    const inv = await this.prisma.subscription_invoices.findFirst({
      where: { id: invoiceId, tenant_id: tenantId },
      omit: SUBSCRIPTION_INVOICES_UNAPPLIED_OMIT,
    });
    if (!inv) throw new NotFoundException('Invoice not found');
    // FR-009: refuse before rendering; no document carries a guessed unit.
    const currency = requireExplicitCurrency(
      inv.currency,
      'subscription invoice',
    );
    const items = Array.isArray(inv.line_items)
      ? (inv.line_items as Array<{ description?: unknown; amount?: unknown }>)
      : [];
    const buf = await new Promise<Buffer>((resolve, reject) => {
      try {
        const doc = new PDFDocument({ margin: 50 });
        const chunks: Buffer[] = [];
        doc.on('data', (c: Buffer) => chunks.push(c));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.fontSize(20).text('SUBSCRIPTION INVOICE', { align: 'center' });
        doc.moveDown();
        doc.fontSize(11);
        doc.text(`Invoice #: ${inv.invoice_number}`);
        doc.text(`Status: ${inv.status ?? 'draft'}`);
        doc.text(
          `Billing period: ${inv.billing_period_start.toISOString().slice(0, 10)} — ${inv.billing_period_end.toISOString().slice(0, 10)}`,
        );
        doc.text(`Due: ${inv.due_date.toISOString().slice(0, 10)}`);
        doc.moveDown();
        for (const it of items) {
          const label =
            typeof it.description === 'string' ? it.description : 'Item';
          doc.text(`${label}  —  ${formatOrganizationBillingMoney(it.amount)}`);
        }
        doc.moveDown();
        doc
          .fontSize(13)
          .text(`Subtotal: ${formatOrganizationBillingMoney(inv.amount)}`);
        doc.text(`Tax: ${formatOrganizationBillingMoney(inv.tax_amount)}`);
        doc.text(
          `Total: ${currency} ${formatOrganizationBillingMoney(inv.total_amount)}`,
        );
        doc.end();
      } catch (e) {
        reject(e instanceof Error ? e : new Error('PDF generation failed'));
      }
    });
    return { url: `data:application/pdf;base64,${buf.toString('base64')}` };
  }
}
