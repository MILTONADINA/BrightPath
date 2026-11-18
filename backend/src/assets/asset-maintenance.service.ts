import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveAssetLeafContext } from './asset-stock-model.helper';
import { readAssetMaintenance } from './asset-maintenance-read.helper';
import { AssetStockModelPageQueryDto } from './dto/asset-stock-model.dto';

/**
 * FR-006 (BP-BLUEPRINT-0752-001): the asset-scoped maintenance chain. The
 * capability `asset.maintenance.read` has no grant source yet (OWNER-GRANT-001),
 * so every caller is refused before any domain read, and a group-root role
 * without a school leaf grant is refused too.
 */
@Injectable()
export class AssetMaintenanceService {
  constructor(private readonly prisma: PrismaService) {}

  async maintenance(
    userId: string,
    assetId: string,
    query: AssetStockModelPageQueryDto,
  ) {
    const ctx = await resolveAssetLeafContext(
      this.prisma,
      userId,
      'asset.maintenance.read',
    );
    return readAssetMaintenance(this.prisma, ctx, assetId, query);
  }
}
