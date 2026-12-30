import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OwnershipRequestDto } from './dto/asset-ownership.dto';
import { ownershipRequestDigest } from './asset-intent-digest.helper';
import { intentReusedWithDifferentRequest } from './asset-intent-conflict.helper';
import { requireTenantSchool } from '../common/tenant-target.helper';

const NEW_OWNER_NOT_FOUND = 'Destination school not found';

/**
 * FR-008 (BP-BLUEPRINT-0753-001), request leg. The owner is read from the asset
 * inside the transaction; a request to the current owner is refused (422), and
 * a second open request for the same asset is refused (409). Nothing about the
 * asset's owner changes here.
 */
export async function executeOwnershipRequest(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  dto: OwnershipRequestDto,
) {
  const digest = ownershipRequestDigest(dto);
  return prisma.$transaction(async (tx) => {
    const prior = await tx.asset_ownership_requests.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      if (prior.intent_digest !== digest) {
        throw intentReusedWithDifferentRequest('ownership request');
      }
      return { request: prior, replayed: true };
    }
    const asset = await tx.assets.findFirst({
      where: { id: dto.assetId, tenant_id: tenantId },
      select: { organization_id: true, legal_owner_organization_id: true },
    });
    if (!asset) throw new NotFoundException('Asset not found');
    // INV-TENANCY-100: the proposed owner is a leaf school of this tenant.
    await requireTenantSchool(
      tx,
      tenantId,
      dto.toOrganizationId,
      NEW_OWNER_NOT_FOUND,
    );
    const owner = asset.legal_owner_organization_id ?? asset.organization_id;
    if (owner === dto.toOrganizationId) {
      throw new UnprocessableEntityException(
        'That school already legally owns this asset',
      );
    }
    const [open] = await tx.$queryRaw<Array<{ id: string }>>(
      Prisma.sql`
        SELECT r.id FROM public.asset_ownership_requests r
        WHERE r.tenant_id = ${tenantId}::uuid
          AND r.asset_id = ${dto.assetId}::uuid
          AND NOT EXISTS (
            SELECT 1 FROM public.asset_ownership_transactions t
            WHERE t.request_id = r.id
          )
        LIMIT 1
      `,
    );
    if (open) {
      throw new ConflictException(
        'An ownership request is already pending for this asset',
      );
    }
    const request = await tx.asset_ownership_requests.create({
      data: {
        tenant_id: tenantId,
        asset_id: dto.assetId,
        intent_id: dto.intent_id,
        intent_digest: digest,
        from_organization_id: owner,
        to_organization_id: dto.toOrganizationId,
        requested_by: actorId,
      },
    });
    return { request, replayed: false };
  });
}

/**
 * FR-008, approval leg. The approver must differ from the requester (403, also a
 * database CHECK). The change is a compare-and-set on the owner the request was
 * made against (409 ASSET.OWNERSHIP.STALE otherwise). The approved transaction
 * row and its audit row commit with the owner change.
 */
export async function executeOwnershipApproval(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  requestId: string,
  intentId: string,
) {
  return prisma.$transaction(async (tx) => {
    const prior = await tx.asset_ownership_transactions.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
    if (prior) {
      if (prior.request_id !== requestId) {
        throw intentReusedWithDifferentRequest('ownership approval');
      }
      return { transaction: prior, replayed: true };
    }
    const request = await tx.asset_ownership_requests.findFirst({
      where: { id: requestId, tenant_id: tenantId },
    });
    if (!request) throw new NotFoundException('Ownership request not found');
    if (request.requested_by === actorId) {
      throw new ForbiddenException({
        code: 'ASSET.OWNERSHIP.SEPARATION_OF_DUTIES',
        message: 'The requester cannot approve their own ownership change.',
      });
    }
    const decided = await tx.asset_ownership_transactions.findFirst({
      where: { request_id: requestId, tenant_id: tenantId },
    });
    if (decided) {
      throw new ConflictException('Ownership request is already approved');
    }
    // INV-TENANCY-100: a stored owner id is looked up again when it is applied.
    await requireTenantSchool(
      tx,
      tenantId,
      request.to_organization_id,
      NEW_OWNER_NOT_FOUND,
    );
    const { count } = await tx.assets.updateMany({
      where: {
        id: request.asset_id,
        tenant_id: tenantId,
        legal_owner_organization_id: request.from_organization_id,
      },
      data: {
        legal_owner_organization_id: request.to_organization_id,
        updated_at: new Date(),
      },
    });
    if (count !== 1) {
      throw new ConflictException({
        code: 'ASSET.OWNERSHIP.STALE',
        message: 'The legal owner changed since this request was made.',
      });
    }
    const transaction = await tx.asset_ownership_transactions.create({
      data: {
        tenant_id: tenantId,
        request_id: requestId,
        asset_id: request.asset_id,
        intent_id: intentId,
        from_organization_id: request.from_organization_id,
        to_organization_id: request.to_organization_id,
        requested_by: request.requested_by,
        approved_by: actorId,
      },
    });
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: actorId,
        action: 'UPDATE',
        resource_type: 'Asset',
        resource_id: request.asset_id,
        changes: {
          event: 'asset.ownership.approved',
          request_id: requestId,
          from: request.from_organization_id,
          to: request.to_organization_id,
        },
        status: 'success',
      },
    });
    return { transaction, replayed: false };
  });
}
