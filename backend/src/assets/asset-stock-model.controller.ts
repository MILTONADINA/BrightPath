import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AssetStockModelService } from './asset-stock-model.service';
import {
  ApiModelOutcomeCreated,
  ApiModelReadOk,
  ApiModelValuationOk,
} from './asset-stock-model-docs.helper';
import {
  AssetStockModelCustodyHistoryDto,
  AssetStockModelHandoverDto,
  AssetStockModelOutcomeDto,
  AssetStockModelOutcomeRecordDto,
  AssetStockModelPageQueryDto,
  AssetStockModelRegisterPageDto,
  AssetStockModelRegisterQueryDto,
  AssetStockModelValuationDto,
  AssetStockModelValuationMissingDto,
  AssetStockModelValuationQueryDto,
} from './dto/asset-stock-model.dto';

type Req = { user: { sub: string } };
const UUID = new ParseUUIDPipe();

/**
 * Feature 59 (US-59.1, US-59.2, US-59.4): valuation, register, custody history
 * and handover outcomes (stock ledger reads: asset-stock-model-ledger.controller.ts). @Roles is a coarse pre-filter only;
 * the authority is the named capability resolved per school leaf in the
 * service, and every capability here is deny-by-default (OWNER-GRANT-001).
 * Registered before AssetsController so GET /assets/register is not shadowed by
 * GET /assets/:id. The global ReleaseAdmissionGuard and IdempotencyInterceptor
 * apply to every route.
 */
@ApiTags('Assets')
@ApiBearerAuth('supabase-jwt')
@Controller('assets')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.STORE_KEEPER)
export class AssetStockModelController {
  constructor(private readonly service: AssetStockModelService) {}

  @Get('register')
  @ApiModelReadOk(
    'Asset register: state chips, completeness and per-row money; no cross-currency totals',
    AssetStockModelRegisterPageDto,
    'ASSET.REGISTER.NOT_FOUND',
    false,
  )
  register(
    @Request() req: Req,
    @Query() q: AssetStockModelRegisterQueryDto,
  ): Promise<AssetStockModelRegisterPageDto> {
    return this.service.register(req.user.sub, q);
  }

  @Get('custody-handovers/:id')
  @ApiModelReadOk(
    'One custody handover with its release/receipt legs and explicit outcome',
    AssetStockModelHandoverDto,
    'ASSET.CUSTODY.HANDOVER_NOT_FOUND',
  )
  handover(
    @Request() req: Req,
    @Param('id', UUID) id: string,
  ): Promise<AssetStockModelHandoverDto> {
    return this.service.handover(req.user.sub, id);
  }

  @Post('custody-handovers/:id/outcomes')
  @ApiModelOutcomeCreated(AssetStockModelOutcomeRecordDto)
  recordOutcome(
    @Request() req: Req,
    @Param('id', UUID) id: string,
    @Body() dto: AssetStockModelOutcomeDto,
  ): Promise<AssetStockModelOutcomeRecordDto> {
    return this.service.recordOutcome(req.user.sub, id, dto);
  }

  @Get(':id/valuation')
  @ApiModelValuationOk(
    AssetStockModelValuationDto,
    AssetStockModelValuationMissingDto,
  )
  valuation(
    @Request() req: Req,
    @Param('id', UUID) id: string,
    @Query() q: AssetStockModelValuationQueryDto,
  ): Promise<AssetStockModelValuationDto | AssetStockModelValuationMissingDto> {
    return this.service.valuation(req.user.sub, id, q.asOf);
  }

  @Get(':id/custody-history')
  @ApiModelReadOk(
    'Append-only custody events (page <= 100); legal owner from ownership transactions',
    AssetStockModelCustodyHistoryDto,
    'ASSET.REGISTER.NOT_FOUND',
  )
  custodyHistory(
    @Request() req: Req,
    @Param('id', UUID) id: string,
    @Query() q: AssetStockModelPageQueryDto,
  ): Promise<AssetStockModelCustodyHistoryDto> {
    return this.service.custodyHistory(req.user.sub, id, q);
  }
}
