import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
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

  private async tenant(
    userId: string,
    trustedTenantId?: string,
  ): Promise<string> {
    if (trustedTenantId !== undefined) {
      if (!trustedTenantId) {
        throw new ForbiddenException('User not associated with a tenant');
      }
      return trustedTenantId;
    }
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
  async remove(userId: string, id: string, trustedTenantId?: string) {
    const tenantId = await this.tenant(userId, trustedTenantId);
    const res = await this.prisma.tenant_payment_methods.updateMany({
      where: { id, tenant_id: tenantId, deleted_at: null },
      data: { deleted_at: new Date(), updated_at: new Date() },
    });
    if (res.count === 0)
      throw new NotFoundException('Payment method not found');
    return { success: true };
  }

  /** Make `id` the default method for the tenant, clearing the others. */
  async setDefault(userId: string, id: string, trustedTenantId?: string) {
    const tenantId = await this.tenant(userId, trustedTenantId);
    const target = await this.prisma.tenant_payment_methods.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!target) throw new NotFoundException('Payment method not found');

    // Single atomic UPDATE recomputes is_default across every live method in
    // the tenant (true only for the target, false for the rest). One statement
    // takes row locks that serialize concurrent setDefault calls, so two
    // callers can never both leave a default set — unlike a clear-then-set
    // pair whose clear step no-ops when no prior default existed.
    await this.prisma.$executeRaw(Prisma.sql`
      UPDATE tenant_payment_methods
      SET is_default = (id = ${id}::uuid),
          updated_at = now()
      WHERE tenant_id = ${tenantId}::uuid
        AND deleted_at IS NULL
    `);
    return { success: true };
  }
}
