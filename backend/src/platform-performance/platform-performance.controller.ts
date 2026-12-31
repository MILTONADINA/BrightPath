import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PlatformPerformanceDutyGuard } from './platform-performance-duty.guard';
import { PlatformPerformanceDto } from './platform-performance.dto';
import { PlatformPerformanceService } from './platform-performance.service';

/** AC-J056-3: platform control plane, the platform performance duty only. */
@ApiTags('Platform')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Platform operator authority required' })
@SkipSubscription()
@Controller('platform/performance')
@UseGuards(SupabaseGuard, PlatformPerformanceDutyGuard)
export class PlatformPerformanceController {
  constructor(private readonly performance: PlatformPerformanceService) {}

  @Get()
  @ApiOperation({ summary: 'Request figures of the last 24 hours' })
  @ProjectedResponse(PlatformPerformanceDto)
  read() {
    return this.performance.read();
  }
}
