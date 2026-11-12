import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import { consentScopeGrants } from '../common/capabilities/consent-scope.capabilities';
import { privacyActor } from '../privacy-rights/privacy-actor.helper';
import { ConsentScopeService } from './consent-scope.service';
import {
  ConsentScopeCheckDto,
  ConsentScopeCheckResultDto,
  ConsentScopeGrantDto,
  ConsentScopeGrantViewDto,
  ConsentScopeWithdrawDto,
} from './dto/consent-scope.dto';

const IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  required: true,
  description:
    'Required on every mutation; same key with a different payload is 409',
};

/**
 * Feature 83 FR-007 / FR-008 / US-83.5 (BP-BLUEPRINT-0434-CONSENT-001).
 * FULL_SCOPE_PROPOSAL_UNAPPROVED: every capability grant list is empty and the
 * purpose registry is empty, so these routes are deny-by-default until the
 * owner records grants and approved purposes.
 */
@ApiTags('Consents')
@ApiBearerAuth('supabase-jwt')
@ApiResponse({ status: 401, description: 'Unauthorized' })
@ApiResponse({ status: 403, description: 'Forbidden' })
@ApiResponse({
  status: 404,
  description: 'RELEASE.OPERATION.DISABLED or CONSENT.GRANT.NOT_FOUND',
})
@Controller('consents/scoped')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConsentScopeController {
  constructor(private readonly consents: ConsentScopeService) {}

  @Post()
  @Roles(...consentScopeGrants('consent.scoped.grant'))
  @Throttle({ medium: { limit: 10, ttl: 10000 } })
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({
    summary:
      'Grant consent for one exact purpose, field set, audience and notice',
  })
  @ApiResponse({ status: 201, type: ConsentScopeGrantViewDto })
  @ApiResponse({
    status: 422,
    description: 'CONSENT.GRANT.REFUSED (details.code names the defect)',
  })
  @ApiResponse({
    status: 409,
    description: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  grant(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Body() dto: ConsentScopeGrantDto,
  ): Promise<ConsentScopeGrantViewDto> {
    return this.consents.grant(privacyActor(user, req), dto);
  }

  @Post(':id/withdraw')
  @HttpCode(200)
  @Roles(...consentScopeGrants('consent.scoped.withdraw'))
  @Throttle({ medium: { limit: 10, ttl: 10000 } })
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Withdraw one consent grant' })
  @ApiResponse({ status: 200, type: ConsentScopeGrantViewDto })
  @ApiResponse({
    status: 409,
    description:
      'CONSENT.GRANT.ALREADY_WITHDRAWN or CONSENT.GRANT.VERSION_STALE',
  })
  withdraw(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConsentScopeWithdrawDto,
  ): Promise<ConsentScopeGrantViewDto> {
    return this.consents.withdraw(privacyActor(user, req), id, dto);
  }

  @Post('check')
  @HttpCode(200)
  @Roles(...consentScopeGrants('consent.scoped.check'))
  @ApiOperation({
    summary: 'Does a valid grant cover this consent-dependent operation?',
  })
  @ApiResponse({ status: 200, type: ConsentScopeCheckResultDto })
  @ApiResponse({ status: 503, description: 'CONSENT.STORE.UNAVAILABLE' })
  check(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Body() dto: ConsentScopeCheckDto,
  ): Promise<ConsentScopeCheckResultDto> {
    return this.consents.check(privacyActor(user, req), dto);
  }
}
