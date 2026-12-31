import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { ProviderMoneyMessagesIdentityService } from './provider-money-messages-identity.service';
import {
  PROVIDER_OPERATION_ROUTE_ROLES,
  providerOperationActorOf,
} from './provider-operation-actor';
import {
  ProviderMandateCreateDto,
  ProviderOperationViewDto,
  ProviderPayoutCreateDto,
  ProviderPromptCreateDto,
  ProviderTokenizationSessionDto,
} from './dto/provider-money-messages-identity.dto';

/** LB-34 provisional values (feature 75): prompts 3/payer/10 min, payouts and mandates 10/h. */
const PROMPT_LIMIT = { long: { limit: 3, ttl: 600_000 } };
const MONEY_OUT_LIMIT = { long: { limit: 10, ttl: 3_600_000 } };

@ApiTags('Finance provider operations')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'PROVIDER.OPERATION.NOT_ADMITTED, PROVIDER.ACCOUNT.MISMATCH or a missing capability',
})
@ApiConflictResponse({
  description:
    'PROVIDER.INTENT.CONFLICT, PROVIDER.AUTHORITY.STALE or PROVIDER.PROMPT.PENDING',
})
@ApiTooManyRequestsResponse({
  description: 'Rate limited or PROVIDER.THROTTLED',
})
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class ProviderMoneyMessagesIdentityController {
  constructor(
    private readonly operations: ProviderMoneyMessagesIdentityService,
  ) {}

  @Post('mandates')
  @Roles(...PROVIDER_OPERATION_ROUTE_ROLES)
  @AdmitsSchoolGrant('finance.mandate.create')
  @Throttle(MONEY_OUT_LIMIT)
  @ApiOperation({
    summary:
      'Create a recurring mandate intent (its own admitted MANDATE operation)',
  })
  @ApiCreatedResponse({ type: ProviderOperationViewDto })
  createMandate(
    @Req() req: RoleScopedRequest,
    @Body() dto: ProviderMandateCreateDto,
  ) {
    return this.operations.createMandate(providerOperationActorOf(req), dto);
  }

  @Post('payouts')
  @Roles(...PROVIDER_OPERATION_ROUTE_ROLES)
  @AdmitsSchoolGrant('finance.payout.create')
  @Throttle(MONEY_OUT_LIMIT)
  @ApiOperation({
    summary:
      'Create a payout intent awaiting a separate approver (PAYOUT operation)',
  })
  @ApiCreatedResponse({ type: ProviderOperationViewDto })
  createPayout(
    @Req() req: RoleScopedRequest,
    @Body() dto: ProviderPayoutCreateDto,
  ) {
    return this.operations.createPayout(providerOperationActorOf(req), dto);
  }

  @Post('payment-prompts')
  @Roles(...PROVIDER_OPERATION_ROUTE_ROLES)
  @AdmitsSchoolGrant('finance.prompt.send')
  @Throttle(PROMPT_LIMIT)
  @ApiOperation({
    summary: 'Send a mobile payment prompt (its own admitted PROMPT operation)',
  })
  @ApiCreatedResponse({ type: ProviderOperationViewDto })
  createPrompt(
    @Req() req: RoleScopedRequest,
    @Body() dto: ProviderPromptCreateDto,
  ) {
    return this.operations.createPrompt(providerOperationActorOf(req), dto);
  }

  @Post('tokenization/sessions')
  @Roles(...PROVIDER_OPERATION_ROUTE_ROLES)
  @AdmitsSchoolGrant('finance.tokenize.start')
  @Throttle(MONEY_OUT_LIMIT)
  @ApiOperation({
    summary:
      'Start provider-hosted card tokenization; returns only the hosted entry reference',
  })
  @ApiCreatedResponse({ type: ProviderOperationViewDto })
  startTokenization(
    @Req() req: RoleScopedRequest,
    @Body() dto: ProviderTokenizationSessionDto,
  ) {
    return this.operations.startTokenization(
      providerOperationActorOf(req),
      dto,
    );
  }
}
