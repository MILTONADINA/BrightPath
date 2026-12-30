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
import { UniversityResearchReviewService } from './university-research-review.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  CreateResearchReviewDto,
  ResearchReviewFeedbackQueryDto,
} from './dto/university-research-review.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import {
  UniversityResearchReviewFeedbackView,
  UniversityResearchReviewView,
} from './dto/university-research-examination-response.dto';

export const PANEL_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
  UserRole.HOD,
  UserRole.SENIOR_LECTURER,
  UserRole.LECTURER,
] as const;

/**
 * UniversityResearchReviewController - FR-005 / FR-006. Panel decisions on an
 * exact proposal version and audience-bound feedback reads. Routes are relative
 * to the global /api/v1 prefix.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchReviewController {
  constructor(private readonly service: UniversityResearchReviewService) {}

  @Post(':id/reviews')
  @Roles(...PANEL_ROLES)
  @ApiOperation({
    summary:
      'Record a panel decision (approve, require revision, reject or refer) on an examined proposal version',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: UniversityResearchReviewView,
    description: 'Panel decision recorded',
  })
  @ApiResponse({
    status: 400,
    description: 'Validation failed or reason required',
  })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  @ApiResponse({
    status: 409,
    description:
      'RESEARCH.VERSION.CONFLICT, RESEARCH.CONFLICT.OF_INTEREST or RESEARCH.INTENT.CONFLICT',
  })
  createReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateResearchReviewDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.createReview(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }

  @Get(':id/reviews/:reviewId/feedback')
  @Roles(...PANEL_ROLES)
  @ApiOperation({
    summary:
      'Read the reasons of one panel decision for an audience it was released to',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'reviewId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: UniversityResearchReviewFeedbackView,
    description: 'Reasons for the named audience',
  })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({
    status: 404,
    description: 'Research project or review not found',
  })
  feedback(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('reviewId', ParseUUIDPipe) reviewId: string,
    @Query() query: ResearchReviewFeedbackQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.feedbackFor(
      universityAuthorizationContext(req),
      id,
      reviewId,
      query.audience,
    );
  }
}
