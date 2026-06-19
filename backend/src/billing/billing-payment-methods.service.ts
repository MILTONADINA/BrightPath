import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Stored subscription payment methods for the caller's tenant. Removal is a
 * soft-delete (deleted_at = now); set-default flips is_default for the chosen
 * method and clears it on every other live method in the tenant. tenant_id is
 * always derived from the JWT.
 */
@Injectable()
export class BillingPaymentMethodsService {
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

  /** Soft-delete a payment method scoped to the caller's tenant. */
  async remove(userId: string, id: string) {
    const tenantId = await this.tenant(userId);
    const res = await this.prisma.tenant_payment_methods.updateMany({
      where: { id, tenant_id: tenantId, deleted_at: null },
      data: { deleted_at: new Date(), updated_at: new Date() },
    });
    if (res.count === 0)
      throw new NotFoundException('Payment method not found');
    return { success: true };
  }

  /** Make `id` the default method for the tenant, clearing the others. */
  async setDefault(userId: string, id: string) {
    const tenantId = await this.tenant(userId);
    const target = await this.prisma.tenant_payment_methods.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!target) throw new NotFoundException('Payment method not found');

    await this.prisma.$transaction([
      this.prisma.tenant_payment_methods.updateMany({
        where: { tenant_id: tenantId, deleted_at: null, is_default: true },
        data: { is_default: false, updated_at: new Date() },
      }),
      this.prisma.tenant_payment_methods.update({
        where: { id },
        data: { is_default: true, updated_at: new Date() },
      }),
    ]);
    return { success: true };
  }
}
