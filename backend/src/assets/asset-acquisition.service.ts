import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { readAcquisitions } from './asset-acquisition.helper';
import {
  appendConditionEvent,
  readConditionHistory,
} from './asset-condition.helper';
import { resolveAssetLeafContext } from './asset-stock-model.helper';
import {
  AssetEvidenceConditionEventDto,
  AssetEvidencePageQueryDto,
} from './dto/asset-evidence.dto';

/**
 * Feature 59 FR-004/FR-005 (BP-BLUEPRINT-0751-001): acquisition records and
 * versioned condition/location. Each method resolves the caller's tenant and
 * school leaves for exactly one capability before any domain read. The three
 * capabilities are deny-by-default (no grant source until OWNER-GRANT-001), so
 * each refuses every caller until a grant is declared.
 */
@Injectable()
export class AssetAcquisitionService {
  constructor(private readonly prisma: PrismaService) {}

  async acquisitions(
    userId: string,
    assetId: string,
    query: AssetEvidencePageQueryDto,
  ) {
    const ctx = await resolveAssetLeafContext(
      this.prisma,
      userId,
      'asset.acquisition.read',
    );
    return readAcquisitions(this.prisma, ctx, assetId, query);
  }

  async conditionHistory(
    userId: string,
    assetId: string,
    query: AssetEvidencePageQueryDto,
  ) {
    const ctx = await resolveAssetLeafContext(
      this.prisma,
      userId,
      'asset.condition.history.read',
    );
    return readConditionHistory(this.prisma, ctx, assetId, query);
  }

  async appendCondition(
    userId: string,
    assetId: string,
    dto: AssetEvidenceConditionEventDto,
  ) {
    const ctx = await resolveAssetLeafContext(
      this.prisma,
      userId,
      'asset.condition.append',
    );
    return appendConditionEvent(this.prisma, ctx, userId, assetId, dto);
  }
}
