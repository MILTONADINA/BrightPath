import {
  ConflictException,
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

  /**
   * List bank-transfer requests for the caller's tenant, newest first. An
   * absent status means "no status filter". Rows are projected to the shape
   * the portal review table consumes; columns the table lacks (bank/account
   * names, proof url) are returned as empty strings so the UI renders safely.
   */
  async list(userId: string, status?: string) {
    const tenantId = await this.tenant(userId);
    const rows = await this.prisma.bank_transfer_requests.findMany({
      where: {
        tenant_id: tenantId,
        ...(status ? { status } : {}),
      },
      orderBy: { created_at: 'desc' },
      take: 500,
    });
    return rows.map((r) => ({
      id: r.id,
      reference_number: r.id,
      amount: r.amount ? Number(r.amount) : 0,
      currency: '',
      user_bank_name: '',
      user_account_name: '',
      user_account_number: '',
      recipient_bank_name: '',
      recipient_account_name: '',
      recipient_account_number: '',
      status: r.status ?? 'pending',
      created_at: r.created_at ? r.created_at.toISOString() : '',
      expires_at: '',
      verification_notes: r.reason ?? undefined,
    }));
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
    // Compare-and-set: only a still-pending row may be reviewed, so a terminal
    // state (verified/rejected) can never be re-flipped and its reviewer/reason
    // cannot be overwritten by a second reviewer racing the first.
    const { count } = await this.prisma.bank_transfer_requests.updateMany({
      where: { id: requestId, tenant_id: tenantId, status: 'pending' },
      data: {
        status,
        approved_by: userId,
        reason: dto.notes ?? undefined,
        updated_at: new Date(),
      },
    });
    if (count === 0)
      throw new ConflictException('Request has already been reviewed');
    return this.prisma.bank_transfer_requests.findFirst({
      where: { id: requestId, tenant_id: tenantId },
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
