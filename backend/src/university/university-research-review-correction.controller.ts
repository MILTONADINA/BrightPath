import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UniversityResearchReviewCorrectionService } from './university-research-review-correction.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  CreateReviewCorrectionDto,
  ListReviewCorrectionsQueryDto,
} from './dto/university-research-review-correction.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { PANEL_ROLES } from './university-research-review.controller';
import {
  UniversityResearchReviewCorrectionPageView,
  UniversityResearchReviewCorrectionResultView,
} from './dto/university-research-examination-response.dto';

/**
 * UniversityResearchReviewCorrectionController - FR-006 / US-77.3. Corrections
 * and appeals against a panel decision. The original decision is kept; the
 * response states that no data-collection permission is implied.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchReviewCorrectionController {
  constructor(
    private readonly service: UniversityResearchReviewCorrectionService,
  ) {}

  @Post(':id/reviews/:reviewId/corrections')
  @Roles(...PANEL_ROLES)
  @ApiOperation({
    summary:
      'Record a correction or appeal against a panel decision; the original decision is retained',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'reviewId', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: UniversityResearchReviewCorrectionResultView,
    description: 'Correction or appeal recorded',
  })
  @ApiResponse({
    status: 400,
    description: 'Validation failed or reason required',
  })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({
    status: 404,
    description: 'Research project or review not found',
  })
  @ApiResponse({ status: 409, description: 'RESEARCH.INTENT.CONFLICT' })
  recordCorrection(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('reviewId', ParseUUIDPipe) reviewId: string,
    @Body() dto: CreateReviewCorrectionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.recordCorrection(
      universityAuthorizationContext(req),
      id,
      reviewId,
      dto,
    );
  }

  @Get(':id/reviews/:reviewId/corrections')
  @Roles(...PANEL_ROLES)
  @ApiOperation({
    summary: 'List corrections and appeals recorded against one panel decision',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'reviewId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: UniversityResearchReviewCorrectionPageView,
    description: 'Corrections and appeals (max 100 per page)',
  })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  listCorrections(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('reviewId', ParseUUIDPipe) reviewId: string,
    @Query() query: ListReviewCorrectionsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.listCorrections(
      universityAuthorizationContext(req),
      id,
      reviewId,
      query,
    );
  }
}
