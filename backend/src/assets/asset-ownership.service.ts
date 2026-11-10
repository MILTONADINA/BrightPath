import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AssetCategoriesService } from './asset-categories.service';
import { assertActorScopedToOrganization } from '../common/organization-scope.helper';
import { ASSET_ADMIN_ROLES } from './assets-policy.roles';
import {
  OwnershipApprovalDto,
  OwnershipRequestDto,
} from './dto/asset-ownership.dto';
import {
  executeOwnershipApproval,
  executeOwnershipRequest,
} from './asset-ownership-transfer.helper';

/**
 * FR-008 (BP-BLUEPRINT-0753-001): legal ownership changes only through a
 * requested and separately approved ownership transaction. Both legs need the
 * asset capability at the current owner leaf; custody capability is not enough.
 */
@Injectable()
export class AssetOwnershipService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly categories: AssetCategoriesService,
  ) {}

  async request(userId: string, dto: OwnershipRequestDto) {
    const tenantId = await this.categories.getUserTenant(userId);
    const asset = await this.prisma.assets.findFirst({
      where: { id: dto.assetId, tenant_id: tenantId },
      select: { organization_id: true, legal_owner_organization_id: true },
    });
    if (!asset) throw new NotFoundException('Asset not found');
    await assertActorScopedToOrganization(
      this.prisma,
      tenantId,
      userId,
      asset.legal_owner_organization_id ?? asset.organization_id,
      ASSET_ADMIN_ROLES,
      'that owning asset school',
    );
    return executeOwnershipRequest(this.prisma, tenantId, userId, dto);
  }

  async approve(userId: string, requestId: string, dto: OwnershipApprovalDto) {
    const tenantId = await this.categories.getUserTenant(userId);
    const request = await this.prisma.asset_ownership_requests.findFirst({
      where: { id: requestId, tenant_id: tenantId },
      select: { from_organization_id: true },
    });
    if (!request) throw new NotFoundException('Ownership request not found');
    await assertActorScopedToOrganization(
      this.prisma,
      tenantId,
      userId,
      request.from_organization_id,
      ASSET_ADMIN_ROLES,
      'that owning asset school',
    );
    return executeOwnershipApproval(
      this.prisma,
      tenantId,
      userId,
      requestId,
      dto.intent_id,
    );
  }
}
