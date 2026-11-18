import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { CatalogueOperation } from '../release/release-operation.decorator';
import { ReleaseOperationGuard } from '../release/release-operation.guard';
import {
  SaasLifecycleCollectionIntentsPageDto,
  SaasLifecycleCollectionIntentsQueryDto,
  SaasLifecycleEligibilityQueryDto,
  SaasLifecycleReactivationEligibilityDto,
  SaasLifecycleRenewalsDuePageDto,
  SaasLifecycleRenewalsDueQueryDto,
} from './dto/saas-lifecycle-read.dto';
import { SaasLifecycleReadService } from './saas-lifecycle-read.service';
import { SaasReactivationService } from './saas-reactivation.service';

/**
 * Feature 93 operator console reads (US-93.4, US-93.7; FR-007, FR-012,
 * FR-013). Control-plane, platform operator only, read-only: no route here
 * writes or changes subscription state. Each route is bound to its own
 * catalogue operation and stays disabled until the active release profile
 * admits that exact id. Lists are keyset-paged (default 25, at most 100).
 */
@ApiTags('Platform Subscriptions')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/subscriptions')
@UseGuards(SupabaseGuard, RolesGuard, ReleaseOperationGuard)
@Roles(UserRole.PLATFORM_ADMIN)
export class SaasOperatorQueueController {
  constructor(
    private readonly reads: SaasLifecycleReadService,
    private readonly reactivation: SaasReactivationService,
  ) {}

  @Get('renewals-due')
  @CatalogueOperation('saas.subscription.renewals_due.list')
  @ApiOperation({ summary: 'Subscriptions due for renewal (keyset, <= 100)' })
  @ApiOkResponse({ type: SaasLifecycleRenewalsDuePageDto })
  renewalsDue(@Query() query: SaasLifecycleRenewalsDueQueryDto) {
    return this.reads.renewalsDue(query);
  }

  @Get('collection-intents')
  @CatalogueOperation('saas.collection_intent.list')
  @ApiOperation({
    summary:
      'Collection intents with status, indeterminate flag and effect id (keyset, <= 100; never summed across currencies)',
  })
  @ApiOkResponse({ type: SaasLifecycleCollectionIntentsPageDto })
  collectionIntents(@Query() query: SaasLifecycleCollectionIntentsQueryDto) {
    return this.reads.collectionIntents(query);
  }

  @Get(':id/reactivation-eligibility')
  @CatalogueOperation('saas.subscription.reactivation_eligibility.read')
  @ApiOperation({
    summary:
      'Evaluate reactivation eligibility with the itemized blocker list; no state change',
  })
  @ApiOkResponse({ type: SaasLifecycleReactivationEligibilityDto })
  reactivationEligibility(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: SaasLifecycleEligibilityQueryDto,
  ) {
    return this.reactivation.eligibility(id, query.new_terms_ref ?? null);
  }
}
