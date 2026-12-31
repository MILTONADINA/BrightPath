import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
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
  AmendHostelDto,
  CreateHostelDto,
} from './dto/tertiary-accommodation.dto';
import { HostelViewDto } from './dto/tertiary-accommodation-response.dto';
import {
  HOUSING_APPROVE,
  HOUSING_READ,
} from '../common/capabilities/tertiary-accommodation.capabilities';
import {
  RequiresAccommodationCapability,
  TertiaryAccommodationGuard,
} from './tertiary-accommodation.guard';
import { TertiaryHostelsService } from './tertiary-hostels.service';

/** Feature 06 FR-014 (J088): hostel lifecycle. */
@ApiTags('Tertiary Accommodation')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/hostels')
@UseGuards(SupabaseGuard, TertiaryAccommodationGuard)
export class TertiaryHostelsController {
  constructor(private readonly hostels: TertiaryHostelsService) {}

  @Post()
  @HttpCode(201)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresAccommodationCapability(HOUSING_READ)
  @ProjectResponseOnto(HostelViewDto)
  @ApiOperation({ summary: 'Create one hostel of a school' })
  @ApiResponse({ status: 201, type: HostelViewDto })
  @ApiResponse({ status: 404, description: 'School not in scope' })
  @ApiResponse({ status: 409, description: 'Code already used differently' })
  create(@Body() dto: CreateHostelDto, @Req() req: RoleScopedRequest) {
    return this.hostels.create(accommodationActor(req), dto);
  }

  @Patch(':hostelId')
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresAccommodationCapability(HOUSING_READ)
  @ProjectResponseOnto(HostelViewDto)
  @ApiOperation({ summary: 'Amend a hostel' })
  @ApiResponse({ status: 200, type: HostelViewDto })
  @ApiResponse({ status: 404, description: 'Hostel not found in scope' })
  amend(
    @Param('hostelId', ParseUUIDPipe) hostelId: string,
    @Body() dto: AmendHostelDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.hostels.amend(accommodationActor(req), hostelId, dto);
  }

  @Post(':hostelId/retire')
  @HttpCode(200)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresAccommodationCapability(HOUSING_APPROVE)
  @ProjectResponseOnto(HostelViewDto)
  @ApiOperation({ summary: 'Retire a hostel with no live allocation' })
  @ApiResponse({ status: 200, type: HostelViewDto })
  @ApiResponse({ status: 409, description: 'Live allocations exist' })
  retire(
    @Param('hostelId', ParseUUIDPipe) hostelId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.hostels.retire(accommodationActor(req), hostelId);
  }

  @Post(':hostelId/reopen')
  @HttpCode(200)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresAccommodationCapability(HOUSING_APPROVE)
  @ProjectResponseOnto(HostelViewDto)
  @ApiOperation({ summary: 'Reopen a retired hostel' })
  @ApiResponse({ status: 200, type: HostelViewDto })
  reopen(
    @Param('hostelId', ParseUUIDPipe) hostelId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.hostels.reopen(accommodationActor(req), hostelId);
  }
}
