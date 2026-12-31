import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import { accommodationActor } from './tertiary-accommodation.actor';
import {
  TertiaryAllocateBedDto,
  AllocationListQueryDto,
  CheckInDto,
  CheckOutDto,
} from './dto/tertiary-accommodation.dto';
import {
  HostelAllocationPageDto,
  HostelAllocationViewDto,
} from './dto/tertiary-accommodation-response.dto';
import {
  HOUSING_APPROVE,
  HOUSING_DRAFT,
} from '../common/capabilities/tertiary-accommodation.capabilities';
import {
  RequiresAccommodationCapability,
  TertiaryAccommodationGuard,
} from './tertiary-accommodation.guard';
import { TertiaryAllocationsService } from './tertiary-allocations.service';
import { TertiaryResidencyService } from './tertiary-residency.service';

/** Feature 06 FR-015 (J104): allocate, check in, check out, cancel. */
@ApiTags('Tertiary Accommodation')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/hostel-allocations')
@UseGuards(SupabaseGuard, TertiaryAccommodationGuard)
export class TertiaryHostelAllocationsController {
  constructor(
    private readonly allocations: TertiaryAllocationsService,
    private readonly residency: TertiaryResidencyService,
  ) {}

  @Get()
  @RequiresAccommodationCapability('housing-view')
  @ProjectResponseOnto(HostelAllocationPageDto)
  @ApiOperation({ summary: 'List allocations in scope (cursor, max 100)' })
  @ApiResponse({ status: 200, type: HostelAllocationPageDto })
  list(@Query() query: AllocationListQueryDto, @Req() req: RoleScopedRequest) {
    return this.allocations.list(accommodationActor(req), query);
  }

  @Post()
  @HttpCode(201)
  @Throttle({ medium: { ttl: 10000, limit: 60 } })
  @RequiresAccommodationCapability(HOUSING_DRAFT)
  @ProjectResponseOnto(HostelAllocationViewDto)
  @ApiOperation({ summary: 'Allocate one bed for one semester' })
  @ApiResponse({ status: 201, type: HostelAllocationViewDto })
  @ApiResponse({ status: 404, description: 'Room or learner not in scope' })
  @ApiResponse({
    status: 409,
    description: 'Full, bed taken or already housed',
  })
  allocate(@Body() dto: TertiaryAllocateBedDto, @Req() req: RoleScopedRequest) {
    return this.allocations.allocate(accommodationActor(req), dto);
  }

  @Post(':id/check-in')
  @HttpCode(200)
  @Throttle({ medium: { ttl: 10000, limit: 60 } })
  @RequiresAccommodationCapability(HOUSING_APPROVE)
  @ProjectResponseOnto(HostelAllocationViewDto)
  @ApiOperation({ summary: 'Record an observed check-in' })
  @ApiResponse({ status: 200, type: HostelAllocationViewDto })
  @ApiResponse({ status: 409, description: 'Wrong state or bed occupied' })
  checkIn(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CheckInDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.residency.checkIn(accommodationActor(req), id, dto);
  }

  @Post(':id/check-out')
  @HttpCode(200)
  @Throttle({ medium: { ttl: 10000, limit: 60 } })
  @RequiresAccommodationCapability(HOUSING_APPROVE)
  @ProjectResponseOnto(HostelAllocationViewDto)
  @ApiOperation({ summary: 'Record an observed check-out (no money effect)' })
  @ApiResponse({ status: 200, type: HostelAllocationViewDto })
  @ApiResponse({ status: 409, description: 'Wrong state' })
  checkOut(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CheckOutDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.residency.checkOut(accommodationActor(req), id, dto);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresAccommodationCapability(HOUSING_APPROVE)
  @ProjectResponseOnto(HostelAllocationViewDto)
  @ApiOperation({ summary: 'Cancel an allocation that was not checked in' })
  @ApiResponse({ status: 200, type: HostelAllocationViewDto })
  @ApiResponse({
    status: 409,
    description: 'Wrong state, or a live accommodation invoice exists',
  })
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.residency.cancel(accommodationActor(req), id);
  }
}
