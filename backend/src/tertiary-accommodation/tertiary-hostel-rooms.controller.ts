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
  AccommodationPageQueryDto,
  AddRoomDto,
} from './dto/tertiary-accommodation.dto';
import {
  HostelRoomPageDto,
  HostelRoomViewDto,
} from './dto/tertiary-accommodation-response.dto';
import {
  HOUSING_APPROVE,
  HOUSING_READ,
} from '../common/capabilities/tertiary-accommodation.capabilities';
import {
  RequiresAccommodationCapability,
  TertiaryAccommodationGuard,
} from './tertiary-accommodation.guard';
import { TertiaryHostelRoomsService } from './tertiary-hostel-rooms.service';

/** Feature 06 FR-014 (J088): the rooms of a hostel. */
@ApiTags('Tertiary Accommodation')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/hostels')
@UseGuards(SupabaseGuard, TertiaryAccommodationGuard)
export class TertiaryHostelRoomsController {
  constructor(private readonly rooms: TertiaryHostelRoomsService) {}

  @Get(':hostelId/rooms')
  @RequiresAccommodationCapability('housing-view')
  @ProjectResponseOnto(HostelRoomPageDto)
  @ApiOperation({ summary: 'List the rooms of a hostel (cursor, max 100)' })
  @ApiResponse({ status: 200, type: HostelRoomPageDto })
  list(
    @Param('hostelId', ParseUUIDPipe) hostelId: string,
    @Query() query: AccommodationPageQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.rooms.list(accommodationActor(req), hostelId, query);
  }

  @Post(':hostelId/rooms')
  @HttpCode(201)
  @Throttle({ medium: { ttl: 10000, limit: 60 } })
  @RequiresAccommodationCapability(HOUSING_READ)
  @ProjectResponseOnto(HostelRoomViewDto)
  @ApiOperation({ summary: 'Add one room to an active hostel' })
  @ApiResponse({ status: 201, type: HostelRoomViewDto })
  @ApiResponse({ status: 409, description: 'Room number already used' })
  add(
    @Param('hostelId', ParseUUIDPipe) hostelId: string,
    @Body() dto: AddRoomDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.rooms.add(accommodationActor(req), hostelId, dto);
  }

  @Post(':hostelId/rooms/:roomId/close')
  @HttpCode(200)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresAccommodationCapability(HOUSING_APPROVE)
  @ProjectResponseOnto(HostelRoomViewDto)
  @ApiOperation({ summary: 'Close a room with no live allocation' })
  @ApiResponse({ status: 200, type: HostelRoomViewDto })
  @ApiResponse({ status: 409, description: 'Live allocations exist' })
  close(
    @Param('hostelId', ParseUUIDPipe) hostelId: string,
    @Param('roomId', ParseUUIDPipe) roomId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.rooms.close(accommodationActor(req), hostelId, roomId);
  }

  @Post(':hostelId/rooms/:roomId/reopen')
  @HttpCode(200)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresAccommodationCapability(HOUSING_APPROVE)
  @ProjectResponseOnto(HostelRoomViewDto)
  @ApiOperation({ summary: 'Reopen a closed room' })
  @ApiResponse({ status: 200, type: HostelRoomViewDto })
  reopen(
    @Param('hostelId', ParseUUIDPipe) hostelId: string,
    @Param('roomId', ParseUUIDPipe) roomId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.rooms.reopen(accommodationActor(req), hostelId, roomId);
  }
}
