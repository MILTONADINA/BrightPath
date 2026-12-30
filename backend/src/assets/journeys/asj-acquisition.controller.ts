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
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { AssetJourneyAdmissionGuard } from './asj-admission.guard';
import { AssetJourneyMutation, AssetJourneyRead } from './asj-decorators';
import { AssetJourneyAcquisitionService } from './asj-acquisition.service';
import { AssetJourneyAdvisoriesService } from './asj-advisories.service';
import { AssetJourneyClassActivationService } from './asj-class-activation.service';
import {
  AssetJourneyCommitmentDto,
  AssetJourneyReceiptDto,
} from './dto/asj-acquisition.dto';
import { AssetJourneyPageQueryDto } from './dto/asj-common.dto';
import { AssetJourneyClassActivationDto } from './dto/asj-reports.dto';
import {
  AssetJourneyAdvisoryPageDto,
  AssetJourneyClassActivationRowDto,
  AssetJourneyCommitmentRowDto,
  AssetJourneyReceiptResultDto,
} from './dto/asj-acquisition-response.dto';

type AuthedRequest = { user: { sub: string } };

/** Feature 58 acquisition stages, advisories and class activation (FR-001/002/009/011). */
@ApiTags('Asset journeys')
@ApiBearerAuth('supabase-jwt')
@Controller()
@UseGuards(SupabaseGuard, AssetJourneyAdmissionGuard)
export class AssetJourneyAcquisitionController {
  constructor(
    private readonly acquisition: AssetJourneyAcquisitionService,
    private readonly advisories: AssetJourneyAdvisoriesService,
    private readonly classes: AssetJourneyClassActivationService,
  ) {}

  @Post('finance/procurement/requisitions/:id/commitments')
  @AssetJourneyMutation('procurement.commitment.record')
  @ApiOperation({
    summary: 'Record an exact purchase commitment (no payment effect)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: AssetJourneyCommitmentRowDto,
    description: 'Commitment recorded or replayed',
  })
  @ApiResponse({ status: 422, description: 'ASSET.APPROVAL.MISSING' })
  commit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssetJourneyCommitmentDto,
    @Request() req: AuthedRequest,
  ) {
    return this.acquisition.recordCommitment(req.user.sub, id, dto);
  }

  @Post('assets/receipts')
  @AssetJourneyMutation('asset.receipt.record')
  @ApiOperation({
    summary: 'Record an inspected (partial/duplicate/excess aware) receipt',
  })
  @ApiResponse({
    status: 201,
    type: AssetJourneyReceiptResultDto,
    description: 'Receipt recorded, or the first receipt for a duplicate note',
  })
  @ApiResponse({ status: 422, description: 'ASSET.UNIT.MISMATCH' })
  receive(@Body() dto: AssetJourneyReceiptDto, @Request() req: AuthedRequest) {
    return this.acquisition.recordReceipt(req.user.sub, dto);
  }

  @Get('assets/stores/advisories')
  @AssetJourneyRead('asset.advisory.list')
  @ApiOperation({
    summary: 'List replenishment advisories (no ordering effect)',
  })
  @ApiResponse({
    status: 200,
    type: AssetJourneyAdvisoryPageDto,
    description: 'Keyset page of advisories',
  })
  listAdvisories(
    @Query() query: AssetJourneyPageQueryDto,
    @Request() req: AuthedRequest,
  ) {
    return this.advisories.list(
      req.user.sub,
      query.organizationId,
      query.limit,
      query.cursor,
    );
  }

  @Post('assets/class-activations')
  @AssetJourneyMutation('asset.class.activate')
  @ApiOperation({
    summary: 'Record the operating inputs that activate an asset class',
  })
  @ApiResponse({
    status: 201,
    type: AssetJourneyClassActivationRowDto,
    description: 'Input set version recorded',
  })
  activateClass(
    @Body() dto: AssetJourneyClassActivationDto,
    @Request() req: AuthedRequest,
  ) {
    return this.classes.record(req.user.sub, dto);
  }
}
