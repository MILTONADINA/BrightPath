import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { ProviderMandateRevoker } from './provider-mandate-revoke.helper';
import {
  PROVIDER_OPERATION_ROUTE_ROLES,
  providerOperationActorOf,
} from './provider-operation-actor';
import { ProviderMandateRevokeDto } from './dto/provider-mandate-revoke.dto';
import { ProviderOperationViewDto } from './dto/provider-money-messages-identity.dto';

/** Same LB-34 provisional money-out limit as mandate creation: 10 per hour. */
const MANDATE_REVOKE_LIMIT = { long: { limit: 10, ttl: 3_600_000 } };

@ApiTags('Finance provider operations')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'Missing finance.mandate.revoke capability or school scope, PROVIDER.OPERATION.NOT_ADMITTED or PROVIDER.ACCOUNT.MISMATCH',
})
@ApiNotFoundResponse({
  description:
    'PROVIDER.OPERATION.NOT_FOUND (also for another tenant or school, or a non-mandate id)',
})
@ApiConflictResponse({
  description:
    'PROVIDER.OPERATION.STATE_INVALID, PROVIDER.AUTHORITY.STALE or PROVIDER.REVOKE.UNCONFIRMED',
})
@ApiTooManyRequestsResponse({
  description: 'Rate limited or PROVIDER.THROTTLED',
})
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class ProviderMandateRevokeController {
  constructor(private readonly revoker: ProviderMandateRevoker) {}

  @Post('mandates/:id/revoke')
  @HttpCode(HttpStatus.OK)
  @Roles(...PROVIDER_OPERATION_ROUTE_ROLES)
  @AdmitsSchoolGrant('finance.mandate.revoke')
  @Throttle(MANDATE_REVOKE_LIMIT)
  @ApiOperation({
    summary:
      'Revoke a SUCCEEDED recurring mandate at the provider (authority revalidated before the effect)',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'Operation id of the MANDATE intent',
  })
  @ApiOkResponse({
    type: ProviderOperationViewDto,
    description: 'The mandate, state REVOKED',
  })
  revoke(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ProviderMandateRevokeDto,
  ) {
    return this.revoker.revoke(providerOperationActorOf(req), id, dto);
  }
}
