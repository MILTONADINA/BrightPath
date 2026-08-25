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
import { decidePrincipalTransfer } from './principal-transfer-transition.helper';
import { authorizeOrganizationTransferReview } from './organization-transfer-authorization.helper';

const APPLIED_TRANSFER_SELECT = {
  id: true,
  tenant_id: true,
  from_principal_id: true,
  to_principal_id: true,
  reason: true,
  effective_date: true,
  status: true,
  approved_by: true,
  approved_at: true,
  created_at: true,
  updated_at: true,
} as const;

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
      // school_id exists only in a pending migration, not the applied contract.
      select: APPLIED_TRANSFER_SELECT,
    });
    if (!request) {
      throw new NotFoundException('Transfer request not found');
    }
    return request;
  }

  /**
   * Cancel a still-pending transfer request in the caller's tenant.
   */
  async cancelTransferRequest(
    requestId: string,
    tenantId: string,
    reviewerId: string,
  ) {
    const request = await this.loadOwnRequest(requestId, tenantId);
    if (request.status !== 'pending') {
      throw new BadRequestException(
        'Only pending transfer requests can be cancelled',
      );
    }
    await authorizeOrganizationTransferReview(
      this.prisma,
      tenantId,
      reviewerId,
      request.from_principal_id,
    );
    // TOCTOU: the pending check above is advisory. Atomic compare-and-set keyed
    // on the source state — a concurrent decide/cancel makes count===0 -> 409.
    const claim = await this.prisma.principal_transfer_requests.updateMany({
      where: {
        id: requestId,
        tenant_id: tenantId,
        from_principal_id: request.from_principal_id,
        status: 'pending',
      },
      data: { status: 'cancelled', updated_at: new Date() },
    });
    if (claim.count === 0) {
      throw new ConflictException('Transfer request is no longer pending');
    }
    return this.prisma.principal_transfer_requests.findFirst({
      where: {
        id: requestId,
        tenant_id: tenantId,
        from_principal_id: request.from_principal_id,
      },
      select: APPLIED_TRANSFER_SELECT,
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

    const authorizedAssignment = await authorizeOrganizationTransferReview(
      this.prisma,
      tenantId,
      reviewerId,
      request.from_principal_id,
    );

    let status: 'approved' | 'scheduled' | 'rejected';
    try {
      status = await decidePrincipalTransfer(
        this.prisma,
        { ...request, tenant_id: tenantId },
        reviewerId,
        approved,
        authorizedAssignment,
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Transfer request has already been decided',
        );
      }
      throw error;
    }
    return { success: true, status };
  }
}
