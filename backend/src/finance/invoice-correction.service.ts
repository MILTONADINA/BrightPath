import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { approveInvoiceCorrection } from './invoice-correction-decision.helper';
import { requestInvoiceCorrection } from './invoice-correction-request.helper';
import type {
  DecideInvoiceCorrectionDto,
  RequestInvoiceCorrectionDto,
} from './dto/invoice-correction.dto';

/**
 * BP-FIN-CORRECTION-001: a reasoned correction that reduces the amount owed on one
 * invoice. A preparer requests it; a different finance approver applies it. Prior
 * invoice and payment facts are never edited. Transactions live in the helpers.
 */
@Injectable()
export class InvoiceCorrectionService {
  constructor(private readonly prisma: PrismaService) {}

  async request(
    userId: string,
    invoiceId: string,
    dto: RequestInvoiceCorrectionDto,
    idempotencyKey: string,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ) {
    const { row } = await requestInvoiceCorrection(this.prisma, {
      userId,
      invoiceId,
      dto,
      idempotencyKey,
      scope,
      tenantId,
    });
    return row;
  }

  async approve(
    approverId: string,
    correctionId: string,
    dto: DecideInvoiceCorrectionDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ) {
    const { row } = await approveInvoiceCorrection(this.prisma, {
      approverId,
      correctionId,
      note: dto.note ?? null,
      scope,
      tenantId,
    });
    return row;
  }
}
