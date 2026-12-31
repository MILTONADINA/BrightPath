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
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { ProviderMoneyMessagesIdentityService } from './provider-money-messages-identity.service';
import { ProviderOperationsReadService } from './provider-operations-read.service';
import {
  PROVIDER_OPERATION_ROUTE_ROLES,
  providerOperationActorOf,
} from './provider-operation-actor';
import {
  ProviderOperationListQueryDto,
  ProviderOperationPageDto,
  ProviderOperationViewDto,
  ProviderPayoutApproveDto,
} from './dto/provider-money-messages-identity.dto';

@ApiTags('Finance provider operations')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Missing capability or school scope' })
@ApiNotFoundResponse({
  description:
    'PROVIDER.OPERATION.NOT_FOUND (also for another tenant, school or payer)',
})
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class ProviderOperationsReadController {
  constructor(
    private readonly reads: ProviderOperationsReadService,
    private readonly operations: ProviderMoneyMessagesIdentityService,
  ) {}

  @Get('operations')
  @Roles(...PROVIDER_OPERATION_ROUTE_ROLES)
  @AdmitsSchoolGrant('finance.operation.read')
  @ApiOperation({
    summary: 'List provider operations of one school (keyset, at most 100)',
  })
  @ApiOkResponse({ type: ProviderOperationPageDto })
  list(
    @Req() req: RoleScopedRequest,
    @Query() query: ProviderOperationListQueryDto,
  ) {
    return this.reads.list(providerOperationActorOf(req), query);
  }

  @Get('operations/:id')
  @Roles(...PROVIDER_OPERATION_ROUTE_ROLES)
  @AdmitsSchoolGrant('finance.operation.read')
  @ApiOperation({
    summary: 'State and reconciliation status of one provider operation',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: ProviderOperationViewDto })
  get(@Req() req: RoleScopedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.reads.get(providerOperationActorOf(req), id);
  }

  @Post('operations/:id/reconcile')
  @Roles(...PROVIDER_OPERATION_ROUTE_ROLES)
  @AdmitsSchoolGrant('finance.operation.reconcile')
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Reconcile an unknown outcome by provider query (never resends)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: ProviderOperationViewDto })
  reconcile(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.reads.reconcile(providerOperationActorOf(req), id);
  }

  @Post('payouts/:id/approve')
  @Roles(...PROVIDER_OPERATION_ROUTE_ROLES)
  @AdmitsSchoolGrant('finance.payout.approve')
  @Throttle({ long: { limit: 10, ttl: 3_600_000 } })
  @ApiOperation({
    summary:
      'Approve a payout (different actor from its preparer) and dispatch it',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: ProviderOperationViewDto })
  approvePayout(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ProviderPayoutApproveDto,
  ) {
    return this.operations.approvePayout(
      providerOperationActorOf(req),
      id,
      dto,
    );
  }
}
