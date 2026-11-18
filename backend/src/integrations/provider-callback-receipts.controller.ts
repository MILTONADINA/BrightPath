import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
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
import { requestActorId, requestTenantId } from '../common/request-identity';
import {
  ApiProviderObservabilityCapabilityGuard,
  RequireApiProviderObservabilityCapability,
} from '../audit/api-provider-observability-capability.guard';
import { ProviderCallbackReconciliationService } from './provider-callback-reconciliation.service';
import {
  ApiProviderObservabilityReceiptDto,
  ApiProviderObservabilityReceiptIdParamDto,
  ApiProviderObservabilityReconcileDto,
} from './dto/provider-callback.dto';

type IdentityRequest = {
  user?: { sub?: string | null; tenant_id?: string | null };
};

/**
 * Feature 55 FR-005 - operator receipt read and reconciliation.
 *
 * Roles are not the authority here (SkipRoles): the capability guard and the
 * service's tenant + school scope are. Both capabilities are granted to no
 * role until OWNER-GRANT-001, so these routes currently answer 403.
 */
@ApiTags('Provider callbacks')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'OPERATION.NOT_PERMITTED' })
@Controller('integrations/callbacks/receipts')
@UseGuards(SupabaseGuard, RolesGuard, ApiProviderObservabilityCapabilityGuard)
@SkipRoles()
export class ProviderCallbackReceiptsController {
  constructor(
    private readonly reconciliation: ProviderCallbackReconciliationService,
  ) {}

  @Get(':id')
  @RequireApiProviderObservabilityCapability('provider.callback.receipt.read')
  @ApiOperation({
    summary: 'Read one provider callback receipt (tenant scoped)',
  })
  @ApiOkResponse({ type: ApiProviderObservabilityReceiptDto })
  @ApiNotFoundResponse({ description: 'RESOURCE.NOT_FOUND' })
  get(
    @Param() params: ApiProviderObservabilityReceiptIdParamDto,
    @Req() req: IdentityRequest,
  ) {
    return this.reconciliation.getReceipt(
      requestTenantId(req),
      requestActorId(req),
      params.id,
    );
  }

  @Post(':id/reconcile')
  @HttpCode(200)
  @RequireApiProviderObservabilityCapability('provider.callback.reconcile')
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
    @Req() req: IdentityRequest,
  ) {
    if (!idempotencyKey && !legacyKey) {
      throw new BadRequestException('Idempotency-Key header is required');
    }
    return this.reconciliation.reconcile(
      requestTenantId(req),
      requestActorId(req),
      params.id,
      dto,
    );
  }
}
