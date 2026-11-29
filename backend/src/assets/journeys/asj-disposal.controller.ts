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
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { AssetJourneyAdmissionGuard } from './asj-admission.guard';
import { AssetJourneyMutation } from './asj-decorators';
import { AssetJourneyDisposalService } from './asj-disposal.service';
import { AssetJourneyDisposalCorrectionsService } from './asj-disposal-corrections.service';
import {
  AssetJourneyDisposalApprovalDto,
  AssetJourneyDisposalCorrectionDto,
  AssetJourneyDisposalEvidenceDto,
  AssetJourneyDisposalRequestDto,
  AssetJourneyDisposalReversalDto,
} from './dto/asj-disposal.dto';
import {
  AssetJourneyDisposalApprovalRowDto,
  AssetJourneyDisposalCorrectionRowDto,
  AssetJourneyDisposalEvidenceRowDto,
  AssetJourneyDisposalRowDto,
} from './dto/asj-disposal-response.dto';

type AuthedRequest = { user: { sub: string } };

/** Feature 58 disposal chain (FR-007, FR-008, US-58.4). */
@ApiTags('Asset journeys')
@ApiBearerAuth('supabase-jwt')
@Controller('assets/disposals')
@UseGuards(SupabaseGuard, AssetJourneyAdmissionGuard)
export class AssetJourneyDisposalController {
  constructor(
    private readonly disposals: AssetJourneyDisposalService,
    private readonly corrections: AssetJourneyDisposalCorrectionsService,
  ) {}

  @Post()
  @AssetJourneyMutation('asset.disposal.request')
  @ApiOperation({ summary: 'Request a reviewed disposal' })
  @ApiResponse({
    status: 201,
    type: AssetJourneyDisposalRowDto,
    description: 'Disposal candidate recorded',
  })
  @ApiResponse({ status: 422, description: 'ASSET.DISPOSAL.REVIEW_MISSING' })
  request(
    @Body() dto: AssetJourneyDisposalRequestDto,
    @Request() req: AuthedRequest,
  ) {
    return this.disposals.request(req.user.sub, dto);
  }

  @Post(':id/approval')
  @AssetJourneyMutation('asset.disposal.approve')
  @ApiOperation({ summary: 'Separation-of-duties approval or refusal' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: AssetJourneyDisposalApprovalRowDto,
    description: 'Decision recorded',
  })
  @ApiResponse({ status: 403, description: 'Requester cannot approve' })
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssetJourneyDisposalApprovalDto,
    @Request() req: AuthedRequest,
  ) {
    return this.disposals.approve(req.user.sub, id, dto);
  }

  @Post(':id/evidence')
  @AssetJourneyMutation('asset.disposal.complete')
  @ApiOperation({
    summary: 'Record evidence and accounting reference; asset becomes disposed',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: AssetJourneyDisposalEvidenceRowDto,
    description: 'Disposal completed',
  })
  complete(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssetJourneyDisposalEvidenceDto,
    @Request() req: AuthedRequest,
  ) {
    return this.disposals.complete(req.user.sub, id, dto);
  }

  @Post(':id/reversal')
  @AssetJourneyMutation('asset.disposal.reverse')
  @ApiOperation({ summary: 'Reverse a disposal while custody is recoverable' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: AssetJourneyDisposalCorrectionRowDto,
    description: 'Reversal appended',
  })
  @ApiResponse({
    status: 422,
    description: 'ASSET.DISPOSAL.PRECONDITION_FAILED',
  })
  reverse(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssetJourneyDisposalReversalDto,
    @Request() req: AuthedRequest,
  ) {
    return this.corrections.reverse(req.user.sub, id, dto);
  }

  @Post(':id/corrections')
  @AssetJourneyMutation('asset.disposal.correct')
  @ApiOperation({
    summary: 'Append a forward correction of classification or value',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: AssetJourneyDisposalCorrectionRowDto,
    description: 'Correction appended',
  })
  correct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssetJourneyDisposalCorrectionDto,
    @Request() req: AuthedRequest,
  ) {
    return this.corrections.correct(req.user.sub, id, dto);
  }
}
