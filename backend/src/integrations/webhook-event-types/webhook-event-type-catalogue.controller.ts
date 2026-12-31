import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { RequireMfaProof } from '../../auth/mfa-proof.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { requestGrantPrincipalId } from '../../common/request-identity';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import {
  WebhookEventTypeDecisionDto,
  WebhookEventTypeDecisionViewDto,
  WebhookEventTypeKeyDto,
  WebhookEventTypePageDto,
  WebhookEventTypeQueryDto,
  WebhookEventTypeReceiptDto,
  WebhookEventTypeSourceDto,
  WebhookEventTypeSourcePageDto,
  WebhookEventTypeSourceQueryDto,
  WebhookEventTypeStateDto,
  WithdrawalKeyDto,
  WithdrawalRequestDto,
  WithdrawalReceiptDto,
} from './webhook-event-type-catalogue.dto';
import { WebhookEventTypeCatalogueService } from './webhook-event-type-catalogue.service';

/** The acting operator: never an impersonation, never a tenant's session. */
export function operatorActor(req: {
  user?: {
    sub?: string;
    tenant_id?: string | null;
    actorSub?: string;
    impersonationSessionId?: string;
  };
}): string {
  if (req.user?.tenant_id) throw new ForbiddenException('Not permitted');
  return requestGrantPrincipalId(req);
}

/** feature 76 FR-014: the platform-owned webhook event-type catalogue. */
@ApiTags('Platform webhook event types')
@ApiBearerAuth('supabase-jwt')
@Throttle({ medium: { limit: 30, ttl: 60_000 } })
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'No live platform operator grant' })
@Controller('platform/webhook-event-types')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
export class WebhookEventTypeCatalogueController {
  constructor(private readonly catalogue: WebhookEventTypeCatalogueService) {}

  @Get()
  @ProjectedResponse(WebhookEventTypePageDto)
  list(
    @Req() req: AuthenticatedRequest,
    @Query() query: WebhookEventTypeQueryDto,
  ): Promise<WebhookEventTypePageDto> {
    return this.catalogue.eventTypes(
      operatorActor(req),
      query.limit,
      query.after,
    );
  }

  @Post('withdrawal-requests')
  @RequireMfaProof()
  @ProjectedResponse(WithdrawalReceiptDto, { created: true })
  requestWithdrawal(
    @Req() req: AuthenticatedRequest,
    @Body() dto: WithdrawalRequestDto,
  ) {
    return this.catalogue.withdraw(
      operatorActor(req),
      dto.event_type,
      dto.reason,
    );
  }

  @Post('withdrawals')
  @RequireMfaProof()
  @ProjectedResponse(WithdrawalReceiptDto, { created: true })
  confirmWithdrawal(
    @Req() req: AuthenticatedRequest,
    @Body() dto: WithdrawalKeyDto,
  ) {
    return this.catalogue.withdraw(operatorActor(req), dto.event_type);
  }

  @Get('sources')
  @ProjectedResponse(WebhookEventTypeSourcePageDto)
  sources(
    @Req() req: AuthenticatedRequest,
    @Query() query: WebhookEventTypeSourceQueryDto,
  ): Promise<WebhookEventTypeSourcePageDto> {
    return this.catalogue.sources(operatorActor(req), query.limit, query.after);
  }

  @Post('sources')
  @RequireMfaProof()
  @ProjectedResponse(WebhookEventTypeStateDto, { created: true })
  @ApiConflictResponse({ description: 'CATALOGUE_*' })
  stage(
    @Req() req: AuthenticatedRequest,
    @Body() dto: WebhookEventTypeSourceDto,
  ): Promise<WebhookEventTypeStateDto> {
    return this.catalogue.stage(operatorActor(req), dto);
  }

  @Post('sources/decisions')
  @RequireMfaProof()
  @ProjectedResponse(WebhookEventTypeDecisionViewDto, { created: true })
  @ApiConflictResponse({ description: 'CATALOGUE_*' })
  decide(
    @Req() req: AuthenticatedRequest,
    @Body() dto: WebhookEventTypeDecisionDto,
  ): Promise<WebhookEventTypeDecisionViewDto> {
    return this.catalogue.decide(operatorActor(req), dto);
  }

  @Post('sources/publications')
  @RequireMfaProof()
  @ProjectedResponse(WebhookEventTypeReceiptDto, { created: true })
  @ApiConflictResponse({ description: 'CATALOGUE_*' })
  publish(
    @Req() req: AuthenticatedRequest,
    @Body() dto: WebhookEventTypeKeyDto,
  ): Promise<WebhookEventTypeReceiptDto> {
    return this.catalogue.publish(operatorActor(req), dto);
  }
}
