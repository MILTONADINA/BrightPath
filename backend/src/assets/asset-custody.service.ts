import {
  BadRequestException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AssetCategoriesService } from './asset-categories.service';
import { assertActorScopedToOrganization } from '../common/organization-scope.helper';
import { ASSET_ADMIN_ROLES } from './assets-policy.roles';
import { CustodyHandoverDto } from './dto/asset-custody.dto';
import { executeCustodyHandover } from './asset-custody-handover.helper';

/**
 * FR-007 (BP-BLUEPRINT-0753-001): custody handovers between school leaves.
 * The actor needs the asset capability at BOTH the source and the destination
 * leaf; a group-root administrator without a leaf grant is refused (403).
 */
@Injectable()
export class AssetCustodyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly categories: AssetCategoriesService,
  ) {}

  async handover(userId: string, dto: CustodyHandoverDto) {
    const tenantId = await this.categories.getUserTenant(userId);
    if (dto.sourceOrganizationId === dto.destinationOrganizationId) {
      throw new UnprocessableEntityException(
        'Source and destination must be different school leaves',
      );
    }
    await assertActorScopedToOrganization(
      this.prisma,
      tenantId,
      userId,
      dto.sourceOrganizationId,
      ASSET_ADMIN_ROLES,
      'that source asset school',
    );
    await assertActorScopedToOrganization(
      this.prisma,
      tenantId,
      userId,
      dto.destinationOrganizationId,
      ASSET_ADMIN_ROLES,
      'that destination asset school',
    );
    if (dto.receiverRef) {
      const receiver = await this.prisma.profiles.findFirst({
        where: { id: dto.receiverRef, tenant_id: tenantId },
        select: { id: true },
      });
      if (!receiver) {
        throw new BadRequestException('Receiver not found in tenant');
      }
    }
    return executeCustodyHandover(this.prisma, tenantId, userId, dto);
  }
}
