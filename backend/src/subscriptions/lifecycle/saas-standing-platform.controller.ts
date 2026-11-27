import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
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
  SaasLifecyclePastDueDto,
  SaasLifecycleReactivationDto,
} from './dto/saas-lifecycle.dto';
import {
  SaasLifecyclePastDueResultDto,
  SaasLifecycleReactivationResultDto,
} from './dto/saas-lifecycle-response.dto';
import { lifecycleActor } from './saas-lifecycle-actor.helper';
import { SaasPastDueService } from './saas-past-due.service';
import { SaasReactivationService } from './saas-reactivation.service';

/**
 * Per-operator bucket (the global AppThrottlerGuard keys on the verified
 * principal) on the shared `long` tier: provisional, calibrated by LB-34.
 */
export const OPERATOR_MUTATION_THROTTLE = {
  long: { ttl: 60000, limit: 10 },
} as const;

/**
 * Feature 93 operator standing routes: past-due entry/exit (US-93.5) and
 * reactivation (US-93.7). Disabled until the exact operation is admitted.
 */
@ApiTags('Platform Subscriptions')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/subscriptions')
@UseGuards(SupabaseGuard, RolesGuard, ReleaseOperationGuard)
@Roles(UserRole.PLATFORM_ADMIN)
export class SaasStandingPlatformController {
  constructor(
    private readonly pastDue: SaasPastDueService,
    private readonly reactivation: SaasReactivationService,
  ) {}

  @Post(':id/past-due')
  @Throttle(OPERATOR_MUTATION_THROTTLE)
  @CatalogueOperation('saas.subscription.past_due.enter')
  @ApiOperation({
    summary: 'Enter past-due under a signed policy with evidence',
  })
  @ApiCreatedResponse({ type: SaasLifecyclePastDueResultDto })
  enterPastDue(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaasLifecyclePastDueDto,
    @Req() req: Request,
  ): ReturnType<SaasPastDueService['enter']> {
    return this.pastDue.enter(id, dto, lifecycleActor(req, 'operator'));
  }

  @Post(':id/past-due/clear')
  @Throttle(OPERATOR_MUTATION_THROTTLE)
  @CatalogueOperation('saas.subscription.past_due.clear')
  @ApiOperation({ summary: 'Clear past-due on recorded settlement evidence' })
  @ApiCreatedResponse({ type: SaasLifecyclePastDueResultDto })
  clearPastDue(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaasLifecyclePastDueDto,
    @Req() req: Request,
  ): ReturnType<SaasPastDueService['clear']> {
    return this.pastDue.clear(id, dto, lifecycleActor(req, 'operator'));
  }

  @Post(':id/reactivation')
  @Throttle(OPERATOR_MUTATION_THROTTLE)
  @CatalogueOperation('saas.subscription.reactivate')
  @ApiOperation({
    summary: 'Reactivate under new terms, or refuse with blockers',
  })
  @ApiCreatedResponse({ type: SaasLifecycleReactivationResultDto })
  reactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaasLifecycleReactivationDto,
    @Req() req: Request,
  ): Promise<SaasLifecycleReactivationResultDto> {
    return this.reactivation.reactivate(
      id,
      dto,
      lifecycleActor(req, 'operator'),
    );
  }
}
