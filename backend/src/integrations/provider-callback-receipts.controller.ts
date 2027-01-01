import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import {
  isImpersonatedRequest,
  requestActorId,
  requestTenantId,
} from '../common/request-identity';
import {
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../auth/role-grants/stored-school-capability.guard';
import { requestSchoolScope } from '../common/guards/school-scoped-resource.guards';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ActingSchoolNarrowGuard } from '../common/guards/acting-school-narrow.guard';
import {
  ApiProviderObservabilityReceiptListQueryDto,
  ApiProviderObservabilityReceiptPageDto,
} from './dto/provider-callback-list.dto';
import { ProviderCallbackReconciliationService } from './provider-callback-reconciliation.service';
import {
  ApiProviderObservabilityReceiptDto,
  ApiProviderObservabilityReceiptIdParamDto,
  ApiProviderObservabilityReconcileDto,
} from './dto/provider-callback.dto';

/**
 * Feature 55 FR-005 - operator receipt read and reconciliation.
 *
 * Roles are not the authority here (SkipRoles): a named school capability is,
 * and it also sets the school scope the service queries. PROVISIONAL.
 */
@ApiTags('Provider callbacks')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'OPERATION.NOT_PERMITTED' })
@Controller('integrations/callbacks/receipts')
@UseGuards(
  SupabaseGuard,
  RolesGuard,
  StoredSchoolCapabilityGuard,
  ActingSchoolNarrowGuard,
)
@SkipRoles()
export class ProviderCallbackReceiptsController {
  constructor(
    private readonly reconciliation: ProviderCallbackReconciliationService,
  ) {}

  @Get()
  @StoredSchoolCapability('provider.callback.receipt.read')
  @ApiOperation({
    summary: 'List provider callback receipts of the acting school',
  })
  @ApiOkResponse({ type: ApiProviderObservabilityReceiptPageDto })
  list(
    @Query() query: ApiProviderObservabilityReceiptListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reconciliation.list(
      requestTenantId(req),
      requestSchoolScope(req),
      query,
    );
  }

  @Get(':id')
  @StoredSchoolCapability('provider.callback.receipt.read')
  @ApiOperation({
    summary: 'Read one provider callback receipt (tenant scoped)',
  })
  @ApiOkResponse({ type: ApiProviderObservabilityReceiptDto })
  @ApiNotFoundResponse({ description: 'RESOURCE.NOT_FOUND' })
  get(
    @Param() params: ApiProviderObservabilityReceiptIdParamDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reconciliation.getReceipt(
      requestTenantId(req),
      requestSchoolScope(req),
      params.id,
    );
  }

  @Post(':id/reconcile')
  @HttpCode(200)
  @StoredSchoolCapability('provider.callback.reconcile')
  @ApiOperation({
    summary: 'Record a reconciliation outcome for a receipt',
    description:
      'Records an outcome only; never applies or replays a provider effect.',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOkResponse({ type: ApiProviderObservabilityReceiptDto })
  @ApiNotFoundResponse({ description: 'RESOURCE.NOT_FOUND' })
  @ApiConflictResponse({
    description:
      'PROVIDER.CALLBACK.RECEIPT_STALE or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  reconcile(
    @Param() params: ApiProviderObservabilityReceiptIdParamDto,
    @Body() dto: ApiProviderObservabilityReconcileDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Headers('x-idempotency-key') legacyKey: string | undefined,
    @Req() req: RoleScopedRequest,
  ) {
    if (!idempotencyKey && !legacyKey) {
      throw new BadRequestException('Idempotency-Key header is required');
    }
    return this.reconciliation.reconcile(
      requestTenantId(req),
      requestActorId(req),
      params.id,
      dto,
      requestSchoolScope(req),
      // A support session never carries this person's second factor.
      isImpersonatedRequest(req) ? null : (req.user?.sessionId ?? null),
    );
  }
}
