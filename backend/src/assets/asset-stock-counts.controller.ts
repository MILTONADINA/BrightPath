import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AssetStockCountsService } from './asset-stock-counts.service';
import {
  AssetStockCorrectionDto,
  AssetStockCountDto,
} from './dto/asset-stock-ledger.dto';
import { AssetStockCountResultDto } from './dto/asset-stock-ledger-response.dto';
import { AssetStockCorrectionResultDto } from './dto/asset-stock-write-response.dto';

type Req = { user: { sub: string } };

/** FR-011: counts never change on-hand; a correction is a separate approval. */
@ApiTags('Assets')
@ApiBearerAuth('supabase-jwt')
@Controller('assets/stores')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssetStockCountsController {
  constructor(private readonly service: AssetStockCountsService) {}

  @Post('counts')
  @Roles(UserRole.ADMIN, UserRole.STORE_KEEPER)
  @ApiOperation({
    summary: 'Record a physical count; opens a variance, never edits on-hand',
  })
  @ApiCreatedResponse({ type: AssetStockCountResultDto })
  recordCount(
    @Request() req: Req,
    @Body() dto: AssetStockCountDto,
  ): Promise<AssetStockCountResultDto> {
    return this.service.recordCount(req.user.sub, dto);
  }

  @Post('variances/:id/corrections')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Authorized correction of a variance by an independent approver',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 403,
    description: 'STOCK.CORRECTION.SEPARATION_OF_DUTIES',
  })
  @ApiResponse({ status: 409, description: 'STOCK.COUNT.STALE' })
  @ApiResponse({
    status: 201,
    type: AssetStockCorrectionResultDto,
    description: 'Created',
  })
  correctVariance(
    @Request() req: Req,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssetStockCorrectionDto,
  ) {
    return this.service.correctVariance(req.user.sub, id, dto);
  }
}
