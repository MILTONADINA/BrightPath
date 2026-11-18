import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveAssetLeafContext } from './asset-stock-model.helper';
import { valueAsset } from './asset-valuation.helper';
import {
  readAssetRegister,
  readCustodyHistory,
} from './asset-register-read.helper';
import {
  OUTCOME_CAPABILITY,
  readHandover,
  recordHandoverOutcome,
} from './asset-custody-outcome.helper';
import {
  readStockRecords,
  type StockRecordKind,
} from './asset-stock-ledger-read.helper';
import {
  AssetStockModelCountPageDto,
  AssetStockModelMovementPageDto,
  AssetStockModelOutcomeDto,
  AssetStockModelPageQueryDto,
  AssetStockModelReservationPageDto,
  AssetStockModelVariancePageDto,
  AssetStockModelRegisterQueryDto,
} from './dto/asset-stock-model.dto';

/**
 * Feature 59 US-59.1/US-59.2/US-59.4 reads and custody outcomes. Each method
 * resolves the caller's tenant and school leaves for exactly one capability
 * before any domain read. Every capability used here is deny-by-default (no
 * grant source until OWNER-GRANT-001), so each refuses until a grant exists.
 */
@Injectable()
export class AssetStockModelService {
  constructor(private readonly prisma: PrismaService) {}

  async valuation(userId: string, assetId: string, asOf: string) {
    const ctx = await resolveAssetLeafContext(
      this.prisma,
      userId,
      'asset.valuation.read',
    );
    return valueAsset(this.prisma, ctx, userId, assetId, asOf);
  }

  async register(userId: string, query: AssetStockModelRegisterQueryDto) {
    const ctx = await resolveAssetLeafContext(
      this.prisma,
      userId,
      'asset.register.read',
    );
    return readAssetRegister(this.prisma, ctx, query);
  }

  async custodyHistory(
    userId: string,
    assetId: string,
    query: AssetStockModelPageQueryDto,
  ) {
    const ctx = await resolveAssetLeafContext(
      this.prisma,
      userId,
      'asset.custody.history.read',
    );
    return readCustodyHistory(this.prisma, ctx, assetId, query);
  }

  async handover(userId: string, handoverId: string) {
    const ctx = await resolveAssetLeafContext(
      this.prisma,
      userId,
      'asset.custody.outcome.read',
    );
    return readHandover(this.prisma, ctx, handoverId);
  }

  async recordOutcome(
    userId: string,
    handoverId: string,
    dto: AssetStockModelOutcomeDto,
  ) {
    const ctx = await resolveAssetLeafContext(
      this.prisma,
      userId,
      OUTCOME_CAPABILITY[dto.outcome],
    );
    return recordHandoverOutcome(this.prisma, ctx, userId, handoverId, dto);
  }

  stockRecords(
    userId: string,
    itemId: string,
    kind: 'movements',
    query: AssetStockModelPageQueryDto,
  ): Promise<AssetStockModelMovementPageDto>;
  stockRecords(
    userId: string,
    itemId: string,
    kind: 'reservations',
    query: AssetStockModelPageQueryDto,
  ): Promise<AssetStockModelReservationPageDto>;
  stockRecords(
    userId: string,
    itemId: string,
    kind: 'counts',
    query: AssetStockModelPageQueryDto,
  ): Promise<AssetStockModelCountPageDto>;
  stockRecords(
    userId: string,
    itemId: string,
    kind: 'variances',
    query: AssetStockModelPageQueryDto,
  ): Promise<AssetStockModelVariancePageDto>;
  async stockRecords(
    userId: string,
    itemId: string,
    kind: StockRecordKind,
    query: AssetStockModelPageQueryDto,
  ): Promise<
    | AssetStockModelMovementPageDto
    | AssetStockModelReservationPageDto
    | AssetStockModelCountPageDto
    | AssetStockModelVariancePageDto
  > {
    const ctx = await resolveAssetLeafContext(
      this.prisma,
      userId,
      'asset.stock.ledger.read',
    );
    return readStockRecords(this.prisma, ctx, itemId, kind, query);
  }
}
