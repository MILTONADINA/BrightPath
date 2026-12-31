import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  CommercialPolicyDraftPageDto,
  CommercialPolicyDraftResponseDto,
  CommercialPolicyPublicationResponseDto,
} from './commercial-policy-response.dto';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import {
  CancellationPolicyDraftDto,
  CommercialPolicyListDto,
  CommercialPolicyPublishDto,
  SubscriptionPolicyDraftDto,
} from './commercial-policy.dto';
import {
  authorityRequired,
  COMMERCIAL_POLICY_FAMILIES,
  type CommercialPolicyFamily,
} from './commercial-policy.port';
import { CommercialPolicyService } from './commercial-policy.service';

const family = new ParseEnumPipe(COMMERCIAL_POLICY_FAMILIES);

/** The policy scope of a request: the principal's own tenant, or the platform
 * default (NULL) for a principal without one. No request field names it. */
const scopeOf = (req: AuthenticatedRequest) => req.user.tenant_id ?? null;

/** INV-AUTHZ-564. A live platform-operator grant gates the door; the authority
 * port decides each step and refuses until it is bound. */
@ApiTags('Commercial policies')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'AUTH.CAPABILITY.REQUIRED' })
@Controller('platform/commercial-policies')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
export class CommercialPolicyController {
  constructor(private readonly policies: CommercialPolicyService) {}

  @Post('cancellation/drafts')
  @ProjectedResponse(CommercialPolicyDraftResponseDto, { created: true })
  @ApiOperation({ summary: 'Draft a tenant cancellation policy version' })
  draftCancellation(
    @Req() req: AuthenticatedRequest,
    @Body() body: CancellationPolicyDraftDto,
  ) {
    const { intent_id, reason, effective_from, valid_to, ...terms } = body;
    const tenantId = scopeOf(req);
    // A cancellation policy always belongs to one tenant.
    if (!tenantId) throw authorityRequired('tenant_scope_required');
    return this.policies.draft(req.user.sub, 'cancellation', {
      tenant_id: tenantId,
      intent_id,
      reason,
      effective_from,
      valid_to,
      terms: { ...terms },
    });
  }

  @Post('subscription/drafts')
  @ProjectedResponse(CommercialPolicyDraftResponseDto, { created: true })
  @ApiOperation({ summary: 'Draft a subscription policy version' })
  draftSubscription(
    @Req() req: AuthenticatedRequest,
    @Body() body: SubscriptionPolicyDraftDto,
  ) {
    const { intent_id, reason, effective_from, ...terms } = body;
    return this.policies.draft(req.user.sub, 'subscription', {
      tenant_id: scopeOf(req),
      intent_id,
      reason,
      effective_from,
      // A term left out is "not set", which every reader treats as absent.
      terms: {
        grace_period_hours: terms.grace_period_hours ?? null,
        notice_hours: terms.notice_hours ?? null,
        appeal_window_hours: terms.appeal_window_hours ?? null,
        skew_tolerance_seconds: terms.skew_tolerance_seconds,
        outage_rule: terms.outage_rule ?? null,
        allows_immediate_cancel: terms.allows_immediate_cancel,
        minimum_rights: terms.minimum_rights,
      },
    });
  }

  @Get(':family/drafts')
  @ProjectedResponse(CommercialPolicyDraftPageDto)
  @ApiOperation({ summary: "List one scope's drafts, newest first" })
  list(
    @Req() req: AuthenticatedRequest,
    @Param('family', family) name: CommercialPolicyFamily,
    @Query() query: CommercialPolicyListDto,
  ) {
    return this.policies.list(req.user.sub, name, {
      ...query,
      tenant_id: scopeOf(req),
    });
  }

  @Post(':family/drafts/:draftId/publication')
  @ProjectedResponse(CommercialPolicyPublicationResponseDto, { created: true })
  @ApiOperation({ summary: "Publish another person's draft as a new version" })
  publish(
    @Req() req: AuthenticatedRequest,
    @Param('family', family) name: CommercialPolicyFamily,
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() body: CommercialPolicyPublishDto,
  ) {
    return this.policies.publish(req.user.sub, name, draftId, {
      tenant_id: scopeOf(req),
      intent_id: body.intent_id,
    });
  }
}
