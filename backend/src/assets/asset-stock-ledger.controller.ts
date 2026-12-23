import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import { AssetStockLedgerService } from './asset-stock-ledger.service';
import {
  AssetStockBalanceDto,
  AssetStockExpiredLotQuarantineDto,
  AssetStockItemClassDto,
  AssetStockMovementDto,
  AssetStockReservationDto,
} from './dto/asset-stock-ledger.dto';
import { AssetStockItemClassResultDto } from './dto/asset-stock-ledger-response.dto';
import {
  AssetStockExpiredLotQuarantineResultDto,
  AssetStockMovementResultDto,
  AssetStockReservationResultDto,
} from './dto/asset-stock-write-response.dto';

type Req = { user: { sub: string } };

/**
 * FR-009/FR-012: the signed stock ledger, reservations and derived balance.
 * Registered before AssetsController so /assets/stores/* is not shadowed by its
 * /assets/:id routes. Every effectful route takes a body intent_id and honours
 * the global Idempotency-Key contract.
 */
@ApiTags('Assets')
@ApiBearerAuth('supabase-jwt')
@Controller('assets/stores')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssetStockLedgerController {
  constructor(private readonly service: AssetStockLedgerService) {}

  @Post('movements')
  @Roles(UserRole.ADMIN, UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'Append one signed stock movement (FR-009)' })
  @ApiResponse({
    status: 201,
    type: AssetStockMovementResultDto,
    description: 'Movement recorded or replayed',
  })
  @ApiResponse({
    status: 422,
    description:
      'STOCK.UNIT.MISMATCH, STOCK.BALANCE.NEGATIVE, STOCK.MOVEMENT.SIGN_INVALID, STOCK.LOT.EXPIRED, ASSET.CLASS.NOT_ENABLED',
  })
  appendMovement(@Request() req: Req, @Body() dto: AssetStockMovementDto) {
    return this.service.appendMovement(req.user.sub, dto);
  }

  /** FR-012: the only path that moves an expired ON_HAND lot to QUARANTINED. */
  @Post('lots/quarantine-expired')
  @Roles(UserRole.ADMIN, UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'Quarantine the on-hand stock of an expired lot' })
  @ApiResponse({
    status: 201,
    type: AssetStockExpiredLotQuarantineResultDto,
    description: 'Both legs recorded, or the recorded pair replayed',
  })
  @ProjectResponseOnto(AssetStockExpiredLotQuarantineResultDto)
  @ApiResponse({
    status: 422,
    description:
      'STOCK.LOT.NOT_EXPIRED, STOCK.LOT.NOTHING_ON_HAND, STOCK.UNIT.MISMATCH, STOCK.BALANCE.NEGATIVE',
  })
  quarantineExpiredLot(
    @Request() req: Req,
    @Body() dto: AssetStockExpiredLotQuarantineDto,
  ) {
    return this.service.quarantineExpiredLot(req.user.sub, dto);
  }

  @Post('reservations')
  @Roles(UserRole.ADMIN, UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'Hold, release or consume a reservation (FR-017)' })
  @ApiResponse({ status: 409, description: 'STOCK.RESERVATION.STALE' })
  @ApiResponse({
    status: 422,
    description: 'STOCK.LOT.EXPIRED, STOCK.BALANCE.NEGATIVE',
  })
  @ApiResponse({
    status: 201,
    type: AssetStockReservationResultDto,
    description: 'Created',
  })
  applyReservation(@Request() req: Req, @Body() dto: AssetStockReservationDto) {
    return this.service.applyReservation(req.user.sub, dto);
  }

  @Get('items/:id/balance')
  @Roles(UserRole.ADMIN, UserRole.STORE_KEEPER, UserRole.TEACHER)
  @ApiOperation({ summary: 'Derived on-hand, available and committed stock' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiOkResponse({ type: AssetStockBalanceDto })
  getBalance(@Request() req: Req, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.getBalance(req.user.sub, id);
  }

  @Put('items/:id/class')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Classify a stock item; disabled classes are refused',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiOkResponse({ type: AssetStockItemClassResultDto })
  classifyItem(
    @Request() req: Req,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssetStockItemClassDto,
  ): Promise<AssetStockItemClassResultDto> {
    return this.service.classifyItem(req.user.sub, id, dto.classCode);
  }
}
