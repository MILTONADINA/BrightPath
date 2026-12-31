import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { requestGrantPrincipalId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { PlatformPerformanceDto } from './platform-performance.dto';
import { PlatformPerformanceService } from './platform-performance.service';

/** AC-J056-3: platform control plane, live operator grant only. */
@ApiTags('Platform')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Platform operator authority required' })
@SkipSubscription()
@Controller('platform/performance')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
export class PlatformPerformanceController {
  constructor(private readonly performance: PlatformPerformanceService) {}

  @Get()
  @ApiOperation({ summary: 'Request figures of the last 24 hours' })
  @ProjectedResponse(PlatformPerformanceDto)
  read(@Req() req: AuthenticatedRequest) {
    // Refuses a support session: grant authority is never impersonated.
    requestGrantPrincipalId(req);
    return this.performance.read();
  }
}
