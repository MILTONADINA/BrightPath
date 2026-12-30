import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FinancePdfService } from './finance-pdf.service';
import { authorizePayerPayment } from './payer-payment-read.helper';
import { financeForbidden } from './finance-refusal';

@Injectable()
export class FinancePayerPaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pdf: FinancePdfService,
  ) {}

  private async tenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) throw financeForbidden('No tenant context');
    return profile.tenant_id;
  }

  async status(userId: string, paymentId: string, authorizedRoles: string[]) {
    const tenantId = await this.tenant(userId);
    return (
      await authorizePayerPayment(
        this.prisma,
        userId,
        tenantId,
        paymentId,
        authorizedRoles,
      )
    ).view;
  }

  async receipt(userId: string, paymentId: string, authorizedRoles: string[]) {
    const tenantId = await this.tenant(userId);
    const payment = await authorizePayerPayment(
      this.prisma,
      userId,
      tenantId,
      paymentId,
      authorizedRoles,
    );
    return this.pdf.receiptPdf(userId, paymentId, undefined, payment.studentId);
  }
}
