import { Body, Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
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
import { AlumniSuccessStoriesService } from './alumni-success-stories.service';
import { AlumniMentorshipIdParamDto } from './dto/alumni-mentorship.dto';
import {
  AlumniStoryClaimDto,
  AlumniStoryDraftDto,
  AlumniStoryPublishDto,
  AlumniStorySubjectAuthorityDto,
  AlumniStoryWithdrawDto,
} from './dto/alumni-success-stories.dto';
import {
  AlumniStoryClaimVerificationResponseDto,
  AlumniStoryPublicationResponseDto,
  AlumniStoryResponseDto,
  AlumniStorySubjectAuthorityResponseDto,
  AlumniStoryWithdrawalResponseDto,
} from './dto/alumni-success-stories-response.dto';

/**
 * Feature 45 FR-008 success stories. Every route needs alumni.story.publish,
 * which is distinct from mentorship and media permission.
 */
@ApiTags('Alumni Success Stories')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'Capability not granted, or ALUMNI.STORY.PUBLICATION_DENIED',
})
@ApiNotFoundResponse({
  description: 'Not found, or RELEASE.OPERATION.DISABLED',
})
@Controller('alumni/success-stories')
@UseGuards(SupabaseGuard, AlumniDmOperationGuard)
export class AlumniSuccessStoriesController {
  constructor(
    private readonly scope: AlumniDmScopeService,
    private readonly stories: AlumniSuccessStoriesService,
  ) {}

  @Post()
  @AlumniDmOperation('ALUMNI_STORY_DRAFT')
  @ApiOperation({ summary: 'Draft a success story (not disclosed)' })
  @ApiResponse({
    status: 201,
    type: AlumniStoryResponseDto,
    description: 'Draft created',
  })
  async draft(@Req() req: Request, @Body() dto: AlumniStoryDraftDto) {
    const scope = await this.scope.resolve(req, 'alumni.story.publish');
    return this.stories.draft(scope, dto);
  }

  @Post(':id/claim-verifications')
  @AlumniDmOperation('ALUMNI_STORY_VERIFY_CLAIM')
  @ApiOperation({
    summary: 'Record claim verification for the current story version',
  })
  @ApiResponse({
    status: 201,
    type: AlumniStoryClaimVerificationResponseDto,
    description: 'Claim verified',
  })
  async verify(
    @Req() req: Request,
    @Param() p: AlumniMentorshipIdParamDto,
    @Body() dto: AlumniStoryClaimDto,
  ) {
    const scope = await this.scope.resolve(req, 'alumni.story.publish');
    return this.stories.verifyClaim(scope, p.id, dto);
  }

  @Post(':id/subject-authorities')
  @AlumniDmOperation('ALUMNI_STORY_SUBJECT_AUTHORITY')
  @ApiOperation({
    summary: 'Record subject consent or lawful basis with approved fields',
  })
  @ApiResponse({
    status: 201,
    type: AlumniStorySubjectAuthorityResponseDto,
    description: 'Subject authority recorded',
  })
  async subject(
    @Req() req: Request,
    @Param() p: AlumniMentorshipIdParamDto,
    @Body() dto: AlumniStorySubjectAuthorityDto,
  ) {
    const scope = await this.scope.resolve(req, 'alumni.story.publish');
    return this.stories.recordSubjectAuthority(scope, p.id, dto);
  }

  @Post(':id/publications')
  @AlumniDmOperation('ALUMNI_STORY_PUBLISH')
  @ApiOperation({
    summary: 'Publish exact approved fields to an audience until expiry',
  })
  @ApiResponse({
    status: 201,
    type: AlumniStoryPublicationResponseDto,
    description: 'Published',
  })
  async publish(
    @Req() req: Request,
    @Param() p: AlumniMentorshipIdParamDto,
    @Body() dto: AlumniStoryPublishDto,
  ) {
    const scope = await this.scope.resolve(req, 'alumni.story.publish');
    return this.stories.publish(scope, p.id, dto);
  }

  @Post(':id/withdraw')
  @AlumniDmOperation('ALUMNI_STORY_WITHDRAW')
  @ApiOperation({
    summary: 'Withdraw or correct; denies new disclosure, keeps provenance',
  })
  @ApiResponse({
    status: 201,
    type: AlumniStoryWithdrawalResponseDto,
    description: 'Withdrawn or returned to draft',
  })
  async withdraw(
    @Req() req: Request,
    @Param() p: AlumniMentorshipIdParamDto,
    @Body() dto: AlumniStoryWithdrawDto,
  ) {
    const scope = await this.scope.resolve(req, 'alumni.story.publish');
    return this.stories.withdraw(scope, p.id, dto);
  }
}
