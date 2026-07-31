import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertActivePrincipalMember } from '../common/principal-transfer-member.guard';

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
    // TOCTOU: the pending check above is advisory. Atomic compare-and-set keyed
    // on the source state — a concurrent decide/cancel makes count===0 -> 409.
    const claim = await this.prisma.principal_transfer_requests.updateMany({
      where: { id: requestId, tenant_id: tenantId, status: 'pending' },
      data: { status: 'cancelled', updated_at: new Date() },
    });
    if (claim.count === 0) {
      throw new ConflictException('Transfer request is no longer pending');
    }
    return this.prisma.principal_transfer_requests.findFirst({
      where: { id: requestId, tenant_id: tenantId },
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

    // TOCTOU: the pending check above is advisory only. Move the real guard
    // INTO the tx as a compare-and-set keyed on the source state — updateMany
    // where status:'pending'. count===0 => a concurrent approve/reject already
    // claimed it between read and write -> 409 (no double role swap). The
    // user_roles mutation runs ONLY after this single winning claim.
    try {
      await this.prisma.$transaction(async (tx) => {
        const claim = await tx.principal_transfer_requests.updateMany({
          where: { id: requestId, tenant_id: tenantId, status: 'pending' },
          data: {
            status: newStatus,
            approved_by: reviewerId,
            approved_at: new Date(),
            updated_at: new Date(),
          },
        });
        if (claim.count === 0) {
          throw new ConflictException(
            'Transfer request has already been decided',
          );
        }

        if (approved) {
          await assertActivePrincipalMember(
            tx,
            tenantId,
            request.to_principal_id,
            'Target',
          );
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
    } catch (e) {
      // A unique-constraint collision (e.g. the target user_role created by a
      // racing winner) also means we lost the race -> 409, not a 500.
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new ConflictException(
          'Transfer request has already been decided',
        );
      }
      throw e;
    }

    return { success: true, status: newStatus };
  }
}
