import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Caller-tenant principal-transfer-request decisions, backed by the existing
 * `principal_transfer_requests` table. Mirrors the platform-level review logic
 * (PlatformTransfersService) but scopes every read/write to the caller's tenant
 * so an admin can only act on requests that belong to their own tenant.
 * tenant_id is always taken from the JWT, never the body. No new tables.
 */
@Injectable()
export class OrganizationTransferWriteService {
  private readonly logger = new Logger(OrganizationTransferWriteService.name);

  constructor(private readonly prisma: PrismaService) {}

  private async loadOwnRequest(requestId: string, tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const request = await this.prisma.principal_transfer_requests.findFirst({
      where: { id: requestId, tenant_id: tenantId },
    });
    if (!request) {
      throw new NotFoundException('Transfer request not found');
    }
    return request;
  }

  /**
   * Cancel a still-pending transfer request in the caller's tenant.
   */
  async cancelTransferRequest(requestId: string, tenantId: string) {
    const request = await this.loadOwnRequest(requestId, tenantId);
    if (request.status !== 'pending') {
      throw new BadRequestException(
        'Only pending transfer requests can be cancelled',
      );
    }
    return this.prisma.principal_transfer_requests.update({
      where: { id: requestId },
      data: { status: 'cancelled', updated_at: new Date() },
    });
  }

  /**
   * Approve or reject a pending transfer request. On approval, the principal
   * role is moved from the source user to the target user within this tenant.
   */
  async decideTransferRequest(
    requestId: string,
    tenantId: string,
    reviewerId: string,
    approved: boolean,
  ) {
    const request = await this.loadOwnRequest(requestId, tenantId);
    if (request.status !== 'pending') {
      throw new BadRequestException(
        'Transfer request has already been decided',
      );
    }

    const newStatus = approved ? 'approved' : 'rejected';

    if (approved) {
      const sourceRole = await this.prisma.user_roles.findFirst({
        where: {
          user_id: request.from_principal_id,
          role: { contains: 'principal' },
          tenant_id: tenantId,
        },
        select: { id: true },
      });
      if (!sourceRole) {
        throw new BadRequestException(
          'Source user is not currently a principal of this tenant',
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.principal_transfer_requests.update({
        where: { id: requestId },
        data: {
          status: newStatus,
          approved_by: reviewerId,
          approved_at: new Date(),
          updated_at: new Date(),
        },
      });

      if (approved) {
        await tx.user_roles.deleteMany({
          where: {
            user_id: request.from_principal_id,
            role: { contains: 'principal' },
            tenant_id: tenantId,
          },
        });
        await tx.user_roles.create({
          data: {
            user_id: request.to_principal_id,
            role: 'principal',
            tenant_id: tenantId,
          },
        });
      }
    });

    return { success: true, status: newStatus };
  }
}
