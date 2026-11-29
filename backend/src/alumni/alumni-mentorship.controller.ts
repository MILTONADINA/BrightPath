import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AlumniDmOperation } from './alumni-dm-operations';
import { AlumniDmOperationGuard } from './alumni-dm-operation.guard';
import { AlumniDmScopeService } from './alumni-dm-scope.service';
import { AlumniMentorshipMatchService } from './alumni-mentorship-match.service';
import { AlumniMentorshipReviewService } from './alumni-mentorship-review.service';
import {
  AlumniMentorshipIdParamDto,
  AlumniMentorshipOfferDto,
  AlumniMentorshipProposalCreateDto,
  AlumniMentorshipProposalQueryDto,
  AlumniMentorshipRequestDto,
  AlumniMentorshipReviewDto,
} from './dto/alumni-mentorship.dto';
import {
  AlumniMentorOfferResponseDto,
  AlumniMentorshipProposalPageResponseDto,
  AlumniMentorshipProposalResponseDto,
  AlumniMentorshipRequestResponseDto,
} from './dto/alumni-mentorship-response.dto';
import { AlumniMentorshipReviewResultResponseDto } from './dto/alumni-mentorship-transition-response.dto';

/**
 * Feature 45 mentorship opt-in, request, proposal queue and human review
 * (FR-005). Hosted under backend/src/alumni until the path widen
 * (STRUCT-MODULE-PATH-WIDEN). Capability-gated; profile-disabled (O-53-4).
 */
@ApiTags('Alumni Mentorship')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted, or self-review' })
@ApiNotFoundResponse({
  description: 'Not found, or RELEASE.OPERATION.DISABLED',
})
@Controller('mentorship')
@UseGuards(SupabaseGuard, AlumniDmOperationGuard)
export class AlumniMentorshipController {
  constructor(
    private readonly scope: AlumniDmScopeService,
    private readonly match: AlumniMentorshipMatchService,
    private readonly reviews: AlumniMentorshipReviewService,
  ) {}

  @Post('offers')
  @AlumniDmOperation('MENTORSHIP_OFFER_CREATE')
  @ApiOperation({ summary: 'Alumnus opts in with expertise and availability' })
  @ApiResponse({
    status: 201,
    type: AlumniMentorOfferResponseDto,
    description: 'Offer recorded (replay returns the original)',
  })
  @ApiResponse({ status: 422, description: 'MENTORSHIP.PURPOSE_GRANT_MISSING' })
  async offer(@Req() req: Request, @Body() dto: AlumniMentorshipOfferDto) {
    const scope = await this.scope.resolve(req, 'mentorship.offer');
    return this.match.createOffer(scope, dto);
  }

  @Post('requests')
  @AlumniDmOperation('MENTORSHIP_REQUEST_CREATE')
  @ApiOperation({
    summary: 'Eligible learner requests a mentor (disabled: O-45-3)',
  })
  @ApiResponse({
    status: 201,
    type: AlumniMentorshipRequestResponseDto,
    description: 'Request recorded',
  })
  @ApiResponse({ status: 422, description: 'MENTORSHIP.LEARNER_INELIGIBLE' })
  async request(@Req() req: Request, @Body() dto: AlumniMentorshipRequestDto) {
    const scope = await this.scope.resolve(req, 'mentorship.request');
    return this.match.createRequest(scope, dto);
  }

  @Post('proposals')
  @AlumniDmOperation('MENTORSHIP_PROPOSAL_CREATE')
  @ApiOperation({ summary: 'Create an explainable proposal for human review' })
  @ApiResponse({
    status: 201,
    type: AlumniMentorshipProposalResponseDto,
    description: 'Proposal queued; creates no relationship',
  })
  async propose(
    @Req() req: Request,
    @Body() dto: AlumniMentorshipProposalCreateDto,
  ) {
    const scope = await this.scope.resolve(req, 'mentorship.review');
    return this.match.createProposal(scope, dto);
  }

  @Get('proposals')
  @AlumniDmOperation('MENTORSHIP_PROPOSAL_LIST')
  @ApiOperation({
    summary: 'Review queue (<=100, oldest first, own proposals excluded)',
  })
  @ApiResponse({
    status: 200,
    type: AlumniMentorshipProposalPageResponseDto,
    description: 'Proposals with explainable factors',
  })
  async proposals(
    @Req() req: Request,
    @Query() q: AlumniMentorshipProposalQueryDto,
  ) {
    const scope = await this.scope.resolve(req, 'mentorship.review');
    return this.match.listProposals(scope, q.limit, q.after);
  }

  @Post('proposals/:id/review')
  @AlumniDmOperation('MENTORSHIP_PROPOSAL_REVIEW')
  @ApiOperation({
    summary: 'Human conflict/suitability/disclosure/consent decision',
  })
  @ApiResponse({
    status: 201,
    type: AlumniMentorshipReviewResultResponseDto,
    description: 'Review recorded; relationship only when approved',
  })
  @ApiResponse({ status: 409, description: 'MENTORSHIP.VERSION_CONFLICT' })
  @ApiResponse({ status: 422, description: 'MENTORSHIP.SAFEGUARDING_BLOCK' })
  async review(
    @Req() req: Request,
    @Param() p: AlumniMentorshipIdParamDto,
    @Body() dto: AlumniMentorshipReviewDto,
  ) {
    const scope = await this.scope.resolve(req, 'mentorship.review');
    return this.reviews.review(scope, p.id, dto);
  }
}
