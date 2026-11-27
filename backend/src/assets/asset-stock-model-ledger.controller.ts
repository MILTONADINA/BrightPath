import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AssetStockModelService } from './asset-stock-model.service';
import { ApiModelReadOk } from './asset-stock-model-docs.helper';
import {
  AssetStockModelCountPageDto,
  AssetStockModelMovementPageDto,
  AssetStockModelPageQueryDto,
  AssetStockModelReservationPageDto,
  AssetStockModelVariancePageDto,
} from './dto/asset-stock-model.dto';

type Req = { user: { sub: string } };
const ITEM = 'STOCK.ITEM.NOT_FOUND';
const UUID = new ParseUUIDPipe();

/**
 * Feature 59 US-59.4 (FR-009/FR-011): read-only movement ledger, reservations,
 * counts and variances of one stock item, as separate keyset-paged lists. None
 * edits the balance (GET items/:id/balance is unchanged). Capability
 * asset.stock.ledger.read is deny-by-default until OWNER-GRANT-001.
 */
@ApiTags('Assets')
@ApiBearerAuth('supabase-jwt')
@Controller('assets/stores')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.STORE_KEEPER)
export class AssetStockModelLedgerController {
  constructor(private readonly service: AssetStockModelService) {}

  @Get('items/:id/movements')
  @ApiModelReadOk(
    'Signed stock movement ledger',
    AssetStockModelMovementPageDto,
    ITEM,
  )
  movements(
    @Request() req: Req,
    @Param('id', UUID) id: string,
    @Query() q: AssetStockModelPageQueryDto,
  ): Promise<AssetStockModelMovementPageDto> {
    return this.service.stockRecords(req.user.sub, id, 'movements', q);
  }

  @Get('items/:id/reservations')
  @ApiModelReadOk(
    'Stock reservations (hold/release/consume)',
    AssetStockModelReservationPageDto,
    ITEM,
  )
  reservations(
    @Request() req: Req,
    @Param('id', UUID) id: string,
    @Query() q: AssetStockModelPageQueryDto,
  ): Promise<AssetStockModelReservationPageDto> {
    return this.service.stockRecords(req.user.sub, id, 'reservations', q);
  }

  @Get('items/:id/counts')
  @ApiModelReadOk(
    'Physical counts (never edit the balance)',
    AssetStockModelCountPageDto,
    ITEM,
  )
  counts(
    @Request() req: Req,
    @Param('id', UUID) id: string,
    @Query() q: AssetStockModelPageQueryDto,
  ): Promise<AssetStockModelCountPageDto> {
    return this.service.stockRecords(req.user.sub, id, 'counts', q);
  }

  @Get('items/:id/variances')
  @ApiModelReadOk(
    'Count variances and whether each is corrected',
    AssetStockModelVariancePageDto,
    ITEM,
  )
  variances(
    @Request() req: Req,
    @Param('id', UUID) id: string,
    @Query() q: AssetStockModelPageQueryDto,
  ): Promise<AssetStockModelVariancePageDto> {
    return this.service.stockRecords(req.user.sub, id, 'variances', q);
  }
}
