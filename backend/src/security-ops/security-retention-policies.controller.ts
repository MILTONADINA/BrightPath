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
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request as ExpressRequest } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  GovernedPageQueryDto,
  GovernedPublicationDto,
  RetentionPublicationView,
  RetentionInForceQueryDto,
  RetentionPolicyDraftDto,
  RetentionPolicyDraftPage,
  RetentionPolicyDraftView,
  RetentionPolicyInForceView,
  RetentionPolicyVersionPage,
  RetentionVersionQueryDto,
} from './dto/security-governance.dto';
import { SecurityActorService } from './security-actor.service';
import { SecurityStepUpGuard } from './security-step-up.guard';
import { SecurityRetentionPoliciesService } from './security-retention-policies.service';

/**
 * Retention policy versions (feature 33 FR-030). No period is defaulted; the
 * school enters it and a named approver publishes it.
 */
@ApiTags('SecurityOps')
@ApiBearerAuth('supabase-jwt')
@Controller('security-ops/retention-policies')
@UseGuards(SupabaseGuard)
export class SecurityRetentionPoliciesController {
  constructor(
    private readonly actors: SecurityActorService,
    private readonly policies: SecurityRetentionPoliciesService,
  ) {}

  @Post('drafts')
  // Replayed by the service's own intent, after the live authority read.
  @SkipIdempotency()
  @ProjectResponseOnto(RetentionPolicyDraftView)
  @ApiOperation({ summary: 'Draft a retention policy version' })
  @ApiResponse({ status: 201, type: RetentionPolicyDraftView })
  @ApiResponse({ status: 403, description: 'Capability required' })
  async draft(
    @Body() dto: RetentionPolicyDraftDto,
    @Request() req: ExpressRequest,
  ) {
    return this.policies.draft(await this.actors.resolve(req.user), dto);
  }

  @Post('drafts/:draftId/publish')
  // Replayed by the service's own intent, after the live authority read.
  @SkipIdempotency()
  @UseGuards(SecurityStepUpGuard)
  @ProjectResponseOnto(RetentionPublicationView)
  @ApiOperation({ summary: 'Publish a draft as a named approver' })
  @ApiResponse({ status: 201, type: RetentionPublicationView })
  @ApiResponse({
    status: 403,
    description: 'Not a named approver, or the drafter',
  })
  @ApiResponse({ status: 409, description: 'Stale or already published' })
  async publish(
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: GovernedPublicationDto,
    @Request() req: ExpressRequest,
  ) {
    return this.policies.publish(
      await this.actors.resolve(req.user),
      draftId,
      dto,
    );
  }

  @Get('drafts')
  @ProjectResponseOnto(RetentionPolicyDraftPage)
  @ApiOperation({ summary: "List the school's retention policy drafts" })
  @ApiResponse({ status: 200, type: RetentionPolicyDraftPage })
  async drafts(
    @Query() query: GovernedPageQueryDto,
    @Request() req: ExpressRequest,
  ) {
    return this.policies.listDrafts(await this.actors.resolve(req.user), query);
  }

  @Get('versions')
  @ProjectResponseOnto(RetentionPolicyVersionPage)
  @ApiOperation({ summary: 'List the published versions of one record kind' })
  @ApiResponse({ status: 200, type: RetentionPolicyVersionPage })
  async versions(
    @Query() query: RetentionVersionQueryDto,
    @Request() req: ExpressRequest,
  ) {
    const { record_kind, ...page } = query;
    return this.policies.listVersions(
      await this.actors.resolve(req.user),
      record_kind,
      page,
    );
  }

  @Get('in-force')
  @ProjectResponseOnto(RetentionPolicyInForceView)
  @ApiOperation({ summary: 'The retention policy the readers use now' })
  @ApiResponse({ status: 200, type: RetentionPolicyInForceView })
  async inForce(
    @Query() query: RetentionInForceQueryDto,
    @Request() req: ExpressRequest,
  ) {
    return this.policies.inForce(
      await this.actors.resolve(req.user),
      query.record_kind,
      query.retention_class,
    );
  }
}
