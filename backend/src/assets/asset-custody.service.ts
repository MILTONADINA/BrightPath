import {
  BadRequestException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AssetCategoriesService } from './asset-categories.service';
import {
  assertActorScopedToOrganization,
  assertScopeCoversResolvedOrganization,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { requireTenantSchool } from '../common/tenant-target.helper';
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
    await this.assertDestination(
      tenantId,
      userId,
      dto.destinationOrganizationId,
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

  /**
   * INV-TENANCY-100: the destination is a leaf school of the tenant that the
   * caller's asset rows cover. Unknown, foreign, group-root and uncovered ids
   * answer the same 404 (feature 59: wrong-school or wrong-tenant ids are 404).
   */
  private async assertDestination(
    tenantId: string,
    userId: string,
    organizationId: string,
  ) {
    const notFound = 'Destination school not found';
    const destination = await requireTenantSchool(
      this.prisma,
      tenantId,
      organizationId,
      notFound,
    );
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      userId,
      ASSET_ADMIN_ROLES,
    );
    assertScopeCoversResolvedOrganization(scope, destination, notFound);
  }
}
