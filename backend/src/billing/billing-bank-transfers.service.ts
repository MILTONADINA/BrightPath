import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreatePaymentEventDto,
  VerifyBankTransferDto,
} from './dto/bank-transfer.dto';

/**
 * Bank-transfer review + payment-event audit log. The bank_transfer_requests
 * row is scoped to the caller's tenant; verify/reject flips status to
 * verified|rejected, stamps the reviewer (approved_by) and stores reviewer
 * notes in `reason`. A separate append-only payment_events row records the
 * outcome. tenant_id + created_by always come from the JWT.
 */
@Injectable()
export class BillingBankTransfersService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!u?.tenant_id) {
      throw new ForbiddenException('User not associated with a tenant');
    }
    return u.tenant_id;
  }

  /** Verify or reject a bank-transfer request inside the caller's tenant. */
  async review(
    userId: string,
    requestId: string,
    action: 'verify' | 'reject',
    dto: VerifyBankTransferDto,
  ) {
    const tenantId = await this.tenant(userId);
    const existing = await this.prisma.bank_transfer_requests.findFirst({
      where: { id: requestId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!existing)
      throw new NotFoundException('Bank transfer request not found');

    const status = action === 'verify' ? 'verified' : 'rejected';
    return this.prisma.bank_transfer_requests.update({
      where: { id: requestId },
      data: {
        status,
        approved_by: userId,
        reason: dto.notes ?? undefined,
        updated_at: new Date(),
      },
    });
  }

  /** Append a payment-event audit row for the caller's tenant. */
  async logPaymentEvent(userId: string, dto: CreatePaymentEventDto) {
    const tenantId = await this.tenant(userId);
    return this.prisma.payment_events.create({
      data: {
        tenant_id: tenantId,
        payment_type: dto.payment_type,
        payment_method: dto.payment_method,
        amount: new Prisma.Decimal(dto.amount),
        currency: dto.currency,
        status: dto.status,
        transaction_id: dto.transaction_id ?? null,
        description: dto.description ?? null,
        created_by: userId,
      },
    });
  }
}
