import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateFeeProfileDto,
  CreateTenantInvoiceDto,
} from './dto/finance-writes.dto';

/**
 * Fee-profile creation (tenant-scoped) + platform-admin subscription writes
 * (delete a plan, generate a tenant invoice). Tenant from the JWT for the
 * tenant-scoped op; platform ops are role-gated at the controller.
 */
@Injectable()
export class FinancePlatformWritesService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  async createFeeProfile(userId: string, dto: CreateFeeProfileDto) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    return this.prisma.fee_profiles.create({
      data: {
        tenant_id: t,
        name: dto.name,
        description: dto.description ?? null,
        fee_structures: [
          {
            amount: dto.amount,
            is_mandatory: dto.is_mandatory ?? true,
            school_id: dto.school_id ?? null,
          },
        ],
      },
    });
  }

  /** Platform admin: delete a global subscription plan. */
  async deleteSubscriptionPlan(planId: string) {
    const { count } = await this.prisma.subscription_plans.deleteMany({
      where: { id: planId },
    });
    if (count === 0) throw new NotFoundException('Plan not found');
    return { success: true };
  }

  /** Platform admin: generate a subscription invoice for a tenant. */
  async createTenantInvoice(
    tenantId: string,
    dto: CreateTenantInvoiceDto,
    stamp: number,
  ) {
    const inv = await this.prisma.subscription_invoices.create({
      data: {
        tenant_id: tenantId,
        invoice_number: `SUB-${stamp}`,
        amount: dto.amount,
        total_amount: dto.amount,
        billing_period_start: new Date(stamp),
        billing_period_end: new Date(dto.due_date),
        due_date: new Date(dto.due_date),
        status: 'pending',
        line_items: [{ description: dto.description, amount: dto.amount }],
      },
      select: { id: true },
    });
    return { invoiceId: inv.id };
  }
}
