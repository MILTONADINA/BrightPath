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
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { CatalogueOperation } from '../release/release-operation.decorator';
import { ReleaseOperationGuard } from '../release/release-operation.guard';
import {
  SaasLifecyclePageQueryDto,
  SaasLifecycleReconcileDto,
  SaasLifecycleRenewalDto,
} from './dto/saas-lifecycle.dto';
import {
  SaasLifecycleReconcileResultDto,
  SaasLifecycleRenewalResultDto,
  SaasLifecycleTermPageDto,
} from './dto/saas-lifecycle-response.dto';
import { lifecycleActor } from './saas-lifecycle-actor.helper';
import { SaasCollectionService } from './saas-collection.service';
import { SaasRenewalService } from './saas-renewal.service';
import { SaasTermQueryService } from './saas-term-query.service';
import { OPERATOR_MUTATION_THROTTLE } from './saas-standing-platform.controller';

/**
 * Feature 93 operator renewal routes (US-93.4, FR-007, FR-008, FR-012).
 * Control-plane: tenant scope is derived from the subscription row. Every
 * route is bound to its own catalogue operation and stays disabled until the
 * active release profile admits that exact operation.
 */
@ApiTags('Platform Subscriptions')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/subscriptions')
@UseGuards(SupabaseGuard, RolesGuard, ReleaseOperationGuard)
@Roles(UserRole.PLATFORM_ADMIN)
export class SaasRenewalPlatformController {
  constructor(
    private readonly renewals: SaasRenewalService,
    private readonly collections: SaasCollectionService,
    private readonly terms: SaasTermQueryService,
  ) {}

  @Post(':id/renewals')
  @Throttle(OPERATOR_MUTATION_THROTTLE)
  @CatalogueOperation('saas.subscription.renew')
  @ApiOperation({
    summary:
      'Create (or converge on) the one term and collection intent for a renewal',
  })
  @ApiCreatedResponse({ type: SaasLifecycleRenewalResultDto })
  renew(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaasLifecycleRenewalDto,
    @Req() req: Request,
  ): Promise<SaasLifecycleRenewalResultDto> {
    return this.renewals.renew(id, dto, lifecycleActor(req, 'operator'));
  }

  @Get(':id/terms')
  @CatalogueOperation('saas.subscription.terms.list')
  @ApiOperation({ summary: 'List subscription terms (keyset, at most 100)' })
  @ApiOkResponse({ type: SaasLifecycleTermPageDto })
  listTerms(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: SaasLifecyclePageQueryDto,
  ): Promise<SaasLifecycleTermPageDto> {
    return this.terms.listTerms(id, query.limit ?? 25, query.after ?? 0);
  }

  @Post(':id/collection-intents/:intentId/reconciliation')
  @Throttle(OPERATOR_MUTATION_THROTTLE)
  @CatalogueOperation('saas.collection_intent.reconcile')
  @ApiOperation({
    summary: 'Reconcile a collection intent to its recorded outcome',
  })
  @ApiCreatedResponse({ type: SaasLifecycleReconcileResultDto })
  reconcile(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('intentId', ParseUUIDPipe) intentId: string,
    @Body() dto: SaasLifecycleReconcileDto,
    @Req() req: Request,
  ): Promise<SaasLifecycleReconcileResultDto> {
    return this.collections.reconcile(
      id,
      intentId,
      dto,
      lifecycleActor(req, 'operator'),
    );
  }
}
