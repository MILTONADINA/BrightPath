import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveAssetCapability } from './asset-capability.helper';
import {
  approveStockCorrection,
  recordStockCount,
} from './asset-stock-count.helper';
import {
  AssetStockCorrectionDto,
  AssetStockCountDto,
} from './dto/asset-stock-ledger.dto';

/** FR-011: physical counts, variances and authorized corrections. */
@Injectable()
export class AssetStockCountsService {
  constructor(private readonly prisma: PrismaService) {}

  async recordCount(userId: string, dto: AssetStockCountDto) {
    const ctx = await resolveAssetCapability(
      this.prisma,
      userId,
      'asset.stock.count.record',
    );
    return recordStockCount(this.prisma, ctx, userId, dto);
  }

  async correctVariance(
    userId: string,
    varianceId: string,
    dto: AssetStockCorrectionDto,
  ) {
    const ctx = await resolveAssetCapability(
      this.prisma,
      userId,
      'asset.stock.correction.approve',
    );
    return approveStockCorrection(this.prisma, ctx, userId, varianceId, dto);
  }
}
