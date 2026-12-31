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
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { RequireMfaProof } from '../../auth/mfa-proof.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { SkipSubscription } from '../../common/decorators/skip-subscription.decorator';
import { PlatformOperatorActs } from '../../platform/platform-operator-acts';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import {
  SubscriptionPolicyDraftDto,
  SubscriptionPolicyListQueryDto,
  SubscriptionPolicyPageDto,
} from './dto/subscription-policy.dto';
import { SubscriptionPolicyService } from './subscription-policy.service';

const READ = 'platform.subscription_policy.read';

/** Feature 93: subscription policy versions. Platform operators only (FR-016). */
@ApiTags('Subscription Policies')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/subscription-policies')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
@SkipSubscription()
export class SubscriptionPolicyController {
  constructor(
    private readonly policies: SubscriptionPolicyService,
    private readonly acts: PlatformOperatorActs,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List published policy versions (max 100)' })
  @ApiOkResponse({ type: SubscriptionPolicyPageDto })
  async versions(
    @Query() query: SubscriptionPolicyListQueryDto,
    @Req() req: Request,
  ) {
    await this.acts.read(req, READ);
    return this.policies.versions(query);
  }

  @Get('school-options')
  @ApiOperation({ summary: 'List the schools a draft may name (max 100)' })
  @ApiOkResponse({ type: SubscriptionPolicyPageDto })
  async schoolOptions(
    @Query() query: SubscriptionPolicyListQueryDto,
    @Req() req: Request,
  ) {
    await this.acts.read(req, READ);
    return this.policies.schoolOptions(query);
  }

  @Get('drafts')
  @ApiOperation({ summary: 'List policy drafts (max 100)' })
  @ApiOkResponse({ type: SubscriptionPolicyPageDto })
  async drafts(
    @Query() query: SubscriptionPolicyListQueryDto,
    @Req() req: Request,
  ) {
    await this.acts.read(req, READ);
    return this.policies.drafts(query);
  }

  @Post('drafts')
  @RequireMfaProof()
  @ApiOperation({ summary: 'Draft a subscription policy' })
  async draft(@Body() dto: SubscriptionPolicyDraftDto, @Req() req: Request) {
    const actorId = await this.acts.write(
      req,
      'platform.subscription_policy.draft',
    );
    return this.policies.draft(actorId, dto);
  }

  @Post('drafts/:draftId/publication')
  @RequireMfaProof()
  @ApiOperation({ summary: 'Publish a draft as a second operator' })
  async publish(
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Req() req: Request,
  ) {
    const actorId = await this.acts.write(
      req,
      'platform.subscription_policy.publish',
      await this.policies.drafterOf(draftId),
    );
    return this.policies.publish(actorId, draftId);
  }
}
