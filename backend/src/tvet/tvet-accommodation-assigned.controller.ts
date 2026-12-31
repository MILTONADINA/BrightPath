import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import type { TvetAccommodationRequestContext } from './competency/tvet-accommodation-grant.guard';
import { TvetAccommodationChoicesService } from './competency/tvet-accommodation-choices.service';
import {
  TvetAccommodationAssignedQueryDto,
  TvetApprovedAdjustmentListDto,
} from './dto/tvet-accommodation-request.dto';

/**
 * Feature 91 FR-023: the assessor of an attempt is its recorded owner, not a
 * grant holder. The service answers anyone else as not found.
 */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiNotFoundResponse({ description: 'Not found in this tenant and school' })
@Controller('tvet/accommodation-assigned')
@UseGuards(SupabaseGuard)
export class TvetAccommodationAssignedController {
  constructor(private readonly choices: TvetAccommodationChoicesService) {}

  @Get()
  @Throttle({ short: { limit: 120, ttl: 60000 } })
  @ApiOperation({
    summary: 'Approved adjustments of an attempt the caller assesses',
  })
  @ApiResponse({ status: 200, type: TvetApprovedAdjustmentListDto })
  @ProjectResponseOnto(TvetApprovedAdjustmentListDto)
  list(
    @Query() query: TvetAccommodationAssignedQueryDto,
    @Req() req: TvetAccommodationRequestContext,
  ) {
    return this.choices.assigned(
      requestTenantId(req),
      requestGrantPrincipalId(req),
      query,
    );
  }
}
