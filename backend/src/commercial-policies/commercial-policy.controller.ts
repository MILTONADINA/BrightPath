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
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import {
  CommercialPolicyDraftPageDto,
  CommercialPolicyDraftResponseDto,
  CommercialPolicyPublicationResponseDto,
  CommercialPolicyTenantPageDto,
} from './commercial-policy-response.dto';
import {
  CancellationPolicyDraftDto,
  CommercialPolicyListDto,
  CommercialPolicyPublishDto,
} from './commercial-policy.dto';
import { CommercialPolicyService } from './commercial-policy.service';

/** INV-AUTHZ-564. A live platform-operator grant gates the door; the authority
 * port (roster entry, grant and, for a write, platform step-up) decides each
 * step. The actor is refused while impersonating. */
@ApiTags('Commercial policies')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'AUTH.CAPABILITY.REQUIRED, LIFECYCLE.OPERATION.NOT_GRANTED or LIFECYCLE.STEP_UP.REQUIRED',
})
@Controller('platform/commercial-policies/cancellation')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
export class CommercialPolicyController {
  constructor(private readonly policies: CommercialPolicyService) {}

  @Get('tenants')
  @ProjectedResponse(CommercialPolicyTenantPageDto)
  @ApiOperation({ summary: 'List the tenants a cancellation policy can name' })
  tenants(@Req() req: Request, @Query() query: CommercialPolicyListDto) {
    return this.policies.tenants(requestGrantPrincipalId(req), query);
  }

  @Get('tenants/:tenantId/drafts')
  @ProjectedResponse(CommercialPolicyDraftPageDto)
  @ApiOperation({ summary: "List one tenant's drafts, newest first" })
  list(
    @Req() req: Request,
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() query: CommercialPolicyListDto,
  ) {
    return this.policies.list(requestGrantPrincipalId(req), tenantId, query);
  }

  @Post('tenants/:tenantId/drafts')
  @RequireMfaProof()
  @ProjectedResponse(CommercialPolicyDraftResponseDto, { created: true })
  @ApiOperation({ summary: 'Draft a tenant cancellation policy version' })
  draft(
    @Req() req: Request,
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() body: CancellationPolicyDraftDto,
  ) {
    return this.policies.draft(
      requestGrantPrincipalId(req),
      tenantId,
      body,
      req,
    );
  }

  @Post('drafts/:draftId/publication')
  @RequireMfaProof()
  @ProjectedResponse(CommercialPolicyPublicationResponseDto, { created: true })
  @ApiOperation({ summary: "Publish another person's draft as a new version" })
  publish(
    @Req() req: Request,
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() body: CommercialPolicyPublishDto,
  ) {
    return this.policies.publish(
      requestGrantPrincipalId(req),
      draftId,
      body.intent_id,
      req,
    );
  }
}
