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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { RequireMfaProof } from '../../auth/mfa-proof.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { SkipSubscription } from '../../common/decorators/skip-subscription.decorator';
import { requestGrantPrincipalId } from '../../common/request-identity';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import {
  SubscriptionPolicyDraftDto,
  SubscriptionPolicyListQueryDto,
} from './dto/subscription-policy.dto';
import { SubscriptionPolicyService } from './subscription-policy.service';

/** Feature 93: subscription policy versions. Platform operators only. */
@ApiTags('Subscription Policies')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/subscription-policies')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
@SkipSubscription()
export class SubscriptionPolicyController {
  constructor(private readonly policies: SubscriptionPolicyService) {}

  @Get()
  @ApiOperation({ summary: 'List published policy versions (max 100)' })
  versions(@Query() query: SubscriptionPolicyListQueryDto) {
    return this.policies.versions(query);
  }

  @Get('drafts')
  @ApiOperation({ summary: 'List policy drafts (max 100)' })
  drafts(@Query() query: SubscriptionPolicyListQueryDto) {
    return this.policies.drafts(query);
  }

  @Post('drafts')
  @RequireMfaProof()
  @ApiOperation({ summary: 'Draft a subscription policy' })
  draft(@Body() dto: SubscriptionPolicyDraftDto, @Req() req: Request) {
    return this.policies.draft(requestGrantPrincipalId(req), dto);
  }

  @Post('drafts/:draftId/publication')
  @RequireMfaProof()
  @ApiOperation({ summary: 'Publish a draft as a second operator' })
  publish(
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Req() req: Request,
  ) {
    return this.policies.publish(requestGrantPrincipalId(req), draftId);
  }
}
