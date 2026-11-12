import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  Res,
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
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requestActorId, requestTenantId } from '../common/request-identity';
import {
  ProviderCustodyAdmissionGuard,
  ProviderCustodyOperationTag,
} from './provider-custody-admission.guard';
import { ProviderCustodyOAuthService } from './provider-custody-oauth.service';
import { OAUTH_RETURN_ROUTE } from './provider-custody.helper';
import {
  ProviderCustodyDisconnectResponseDto,
  ProviderCustodyOAuthCallbackQueryDto,
  ProviderCustodyOAuthStartDto,
  ProviderCustodyOAuthStartResponseDto,
  ProviderCustodyProviderParamDto,
} from './dto/provider-custody.dto';
import {
  issueBrowserBinding,
  takeBrowserBinding,
} from './provider-custody-cookie.helper';
import {
  ProviderCustodyIdempotencyHeader,
  requireProviderCustodyIdempotencyKey,
} from './provider-custody-idempotency.helper';

/**
 * Backend-owned delegated OAuth (feature 73); decision reads live in
 * ProviderDecisionsController.
 * Every route is behind ProviderCustodyAdmissionGuard and is disabled in all
 * profiles (FR-006, FR-015); tenant and principal always come from the JWT.
 */
@ApiTags('Integrations')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED' })
@Controller('integrations')
@UseGuards(SupabaseGuard, RolesGuard, ProviderCustodyAdmissionGuard)
export class ProviderCustodyController {
  constructor(private readonly oauth: ProviderCustodyOAuthService) {}

  private who(req: AuthenticatedRequest) {
    return { tenantId: requestTenantId(req), principalId: requestActorId(req) };
  }

  @Post('oauth/:provider/start')
  @HttpCode(HttpStatus.OK)
  @Throttle({
    short: { limit: 2, ttl: 1000 },
    medium: { limit: 10, ttl: 60000 },
  })
  @ProviderCustodyOperationTag('integrations.delegated_oauth')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Start a backend-owned delegated OAuth connection' })
  @ApiResponse({ status: 200, type: ProviderCustodyOAuthStartResponseDto })
  async start(
    @Param() params: ProviderCustodyProviderParamDto,
    @Body() dto: ProviderCustodyOAuthStartDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ProviderCustodyOAuthStartResponseDto> {
    const who = this.who(req);
    const binding = issueBrowserBinding(res);
    return this.oauth.start(who, params.provider, dto.account_ref, binding);
  }

  @Get('oauth/callback')
  @ProviderCustodyOperationTag('integrations.delegated_oauth')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Complete a delegated OAuth connection' })
  @ApiResponse({
    status: 302,
    description: 'Redirect to the fixed portal route',
  })
  @ApiResponse({ status: 400, description: 'INTEGRATION.OAUTH.STATE_INVALID' })
  async callback(
    @Query() query: ProviderCustodyOAuthCallbackQueryDto,
    @Req() req: AuthenticatedRequest,
    @Res() res: Response,
  ): Promise<void> {
    const binding = takeBrowserBinding(req.headers?.cookie, res);
    await this.oauth.callback(this.who(req), query.state, query.code, binding);
    // Status is read from the API by the portal, never from this URL.
    res.redirect(HttpStatus.FOUND, OAUTH_RETURN_ROUTE);
  }

  @Post('oauth/:provider/disconnect')
  @HttpCode(HttpStatus.OK)
  @ProviderCustodyOperationTag('integrations.delegated_oauth')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN)
  @ApiOperation({
    summary: 'Disconnect a provider; tokens deleted, decisions invalidated',
  })
  @ProviderCustodyIdempotencyHeader()
  @ApiResponse({ status: 200, type: ProviderCustodyDisconnectResponseDto })
  async disconnect(
    @Param() params: ProviderCustodyProviderParamDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: AuthenticatedRequest,
  ): Promise<ProviderCustodyDisconnectResponseDto> {
    requireProviderCustodyIdempotencyKey(idempotencyKey);
    return this.oauth.disconnect(this.who(req), params.provider);
  }
}
