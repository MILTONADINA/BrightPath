import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertPlatformAdminCaller } from './credit-note-apply.helper';
import { FinanceEmailService } from './finance-email.service';
import { FinancePdfService } from './finance-pdf.service';
import type { PlatformSubscriptionInvoiceUpdateDto } from './dto/platform-subscription-invoice-update.dto';
import { sendSubscriptionInvoiceResendOnce } from './subscription-invoice-resend-ledger.helper';
import {
  assertSubscriptionCancellationHasNoPayments,
  lockSubscriptionInvoice,
} from './subscription-invoice-lock.helper';

/**
 * Cross-tenant subscription-invoice actions. Authorization is established
 * before the global lookup, then every effect is rebound to the tenant derived
 * from that authorized invoice row — never to the platform actor's profile.
 */
@Injectable()
export class FinancePlatformInvoiceActionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: FinanceEmailService,
    private readonly pdf: FinancePdfService,
  ) {}

  private async targetTenant(userId: string, invoiceId: string) {
    await assertPlatformAdminCaller(this.prisma, userId);
    const invoice = await this.prisma.subscription_invoices.findFirst({
      where: { id: invoiceId },
      select: { tenant_id: true, status: true, paid_at: true },
    });
    if (!invoice) throw new NotFoundException('Subscription invoice not found');
    return invoice;
  }

  async update(
    userId: string,
    invoiceId: string,
    dto: PlatformSubscriptionInvoiceUpdateDto,
  ) {
    if (dto.status === undefined && dto.due_date === undefined) {
      throw new BadRequestException('At least one editable field is required');
    }
    const authorized = await this.targetTenant(userId, invoiceId);
    return this.prisma.$transaction(async (tx) => {
      await lockSubscriptionInvoice(tx, invoiceId, authorized.tenant_id);
      const invoice = await tx.subscription_invoices.findFirst({
        where: { id: invoiceId, tenant_id: authorized.tenant_id },
        select: { tenant_id: true, status: true, paid_at: true },
      });
      if (!invoice)
        throw new NotFoundException('Subscription invoice not found');
      const currentStatus = (invoice.status ?? 'draft').toLowerCase();
      if (invoice.paid_at || currentStatus === 'paid') {
        throw new ConflictException('A paid invoice cannot be edited directly');
      }
      if (currentStatus === 'cancelled') {
        throw new ConflictException('A cancelled invoice cannot be reopened');
      }
      if (dto.status === 'cancelled') {
        await assertSubscriptionCancellationHasNoPayments(
          tx,
          invoice.tenant_id,
          invoiceId,
        );
      }
      const changed = await tx.subscription_invoices.updateMany({
        where: {
          id: invoiceId,
          tenant_id: invoice.tenant_id,
          status: invoice.status,
          paid_at: null,
        },
        data: {
          ...(dto.status === undefined ? {} : { status: dto.status }),
          ...(dto.due_date === undefined
            ? {}
            : { due_date: new Date(`${dto.due_date}T00:00:00.000Z`) }),
          updated_at: new Date(),
        },
      });
      if (changed.count !== 1) {
        throw new ConflictException(
          'Subscription invoice changed concurrently',
        );
      }
      return { id: invoiceId, tenant_id: invoice.tenant_id };
    });
  }

  async resend(userId: string, invoiceId: string, operationKey: string) {
    const invoice = await this.targetTenant(userId, invoiceId);
    return sendSubscriptionInvoiceResendOnce(
      this.prisma,
      invoice.tenant_id,
      operationKey,
      () =>
        this.email.resendSubscriptionInvoice(
          userId,
          invoiceId,
          invoice.tenant_id,
        ),
    );
  }

  async pdfData(userId: string, invoiceId: string) {
    const invoice = await this.targetTenant(userId, invoiceId);
    return this.pdf.subscriptionInvoicePdf(
      userId,
      invoiceId,
      invoice.tenant_id,
    );
  }
}
