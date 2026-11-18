import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
  ApiResponse,
  ApiCreatedResponse,
  ApiOkResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { WorkLeaveDepsProvider, actorOf } from './work-leave-deps.provider';
import { readDays, recordManualObservation } from './work-leave-time.helper';
import {
  readCaptureCapabilities,
  recordCardObservation,
  recordQrObservation,
  recordRestrictedObservation,
} from './work-leave-capture.helper';
import {
  WorkLeaveCardObservationDto,
  WorkLeaveDayQueryDto,
  WorkLeaveManualObservationDto,
  WorkLeaveQrObservationDto,
  WorkLeaveRestrictedObservationDto,
} from './dto/work-leave-time.dto';
import * as WLRes from './dto/work-leave-route-response.dto';

/**
 * Staff time evidence (FR-004..FR-009). Capture channels other than MANUAL are
 * refused as not admitted unless the leaf school has an enabled capability row;
 * location and biometric also need both approval ids.
 */
@ApiTags('Staff Work and Leave')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted or channel not admitted' })
@ApiNotFoundResponse({ description: 'Not found in caller scope' })
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class WorkLeaveTimeController {
  constructor(private readonly ctx: WorkLeaveDepsProvider) {}

  @Post('time-observations/manual')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Manual time entry with source and uncertainty (FR-005)' })
  @ApiCreatedResponse({ description: 'The recorded observation', type: WLRes.StaffWorkLeaveTimeObservationResponseDto })
  manual(@Body() body: WorkLeaveManualObservationDto, @Req() req: Request): Promise<WLRes.StaffWorkLeaveTimeObservationResponseDto> {
    return recordManualObservation(this.ctx.deps, actorOf(req), body);
  }

  @Post('time-observations/qr')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'QR clock event bound to device and person (FR-006)' })
  @ApiUnprocessableEntityResponse({ description: 'Replayed, copied or wrongly bound capture' })
  @ApiResponse({ status: 201, description: 'Created' })
  qr(@Body() body: WorkLeaveQrObservationDto, @Req() req: Request) {
    return recordQrObservation(this.ctx.deps, actorOf(req), body);
  }

  @Post('time-observations/card')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Card clock event bound to the current card assignment (FR-007)' })
  @ApiUnprocessableEntityResponse({ description: 'Replayed, reassigned or duplicated card' })
  @ApiResponse({ status: 201, description: 'Created' })
  card(@Body() body: WorkLeaveCardObservationDto, @Req() req: Request) {
    return recordCardObservation(this.ctx.deps, actorOf(req), body);
  }

  @Post('time-observations/location')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Location-origin observation; off unless separately approved (FR-008)' })
  @ApiCreatedResponse({ description: 'The recorded observation', type: WLRes.StaffWorkLeaveTimeObservationResponseDto })
  location(@Body() body: WorkLeaveRestrictedObservationDto, @Req() req: Request): Promise<WLRes.StaffWorkLeaveTimeObservationResponseDto> {
    return recordRestrictedObservation(this.ctx.deps, actorOf(req), 'LOCATION', body);
  }

  @Post('time-observations/biometric')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Biometric-origin observation; off unless separately approved (FR-009)' })
  @ApiCreatedResponse({ description: 'The recorded observation', type: WLRes.StaffWorkLeaveTimeObservationResponseDto })
  biometric(@Body() body: WorkLeaveRestrictedObservationDto, @Req() req: Request): Promise<WLRes.StaffWorkLeaveTimeObservationResponseDto> {
    return recordRestrictedObservation(this.ctx.deps, actorOf(req), 'BIOMETRIC', body);
  }

  @Get('time-observations/days')
  @ApiOperation({ summary: 'Scheduled, observed and leave per day; never "absent" (FR-004)' })
  @ApiOkResponse({ description: 'Per-day schedule, observations and leave', type: WLRes.StaffWorkLeaveDaysResponseDto })
  days(@Query() query: WorkLeaveDayQueryDto, @Req() req: Request): Promise<WLRes.StaffWorkLeaveDaysResponseDto> {
    return readDays(this.ctx.deps, actorOf(req), query);
  }

  @Get('capture-capabilities/:organizationId')
  @ApiOperation({ summary: 'Effective capture channel settings for a school (default off)' })
  @ApiOkResponse({ description: 'Effective capture channels', type: WLRes.StaffWorkLeaveCaptureCapabilitiesResponseDto })
  capabilities(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Req() req: Request,
  ): Promise<WLRes.StaffWorkLeaveCaptureCapabilitiesResponseDto> {
    return readCaptureCapabilities(this.ctx.deps, actorOf(req), organizationId);
  }
}
