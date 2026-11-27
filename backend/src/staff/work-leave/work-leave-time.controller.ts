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
import * as Docs from './work-leave-time.controller.swagger';

/**
 * Staff time evidence (FR-004..FR-009). Capture channels other than MANUAL are
 * refused as not admitted unless the leaf school has an enabled capability row;
 * location and biometric also need both approval ids.
 */
@ApiTags('Staff Work and Leave')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse(Docs.CONTROLLER_UNAUTHORIZED)
@ApiForbiddenResponse(Docs.CONTROLLER_FORBIDDEN)
@ApiNotFoundResponse(Docs.CONTROLLER_NOT_FOUND)
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class WorkLeaveTimeController {
  constructor(private readonly ctx: WorkLeaveDepsProvider) {}

  @Post('time-observations/manual')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation(Docs.MANUAL_OPERATION)
  @ApiCreatedResponse(Docs.MANUAL_CREATED)
  manual(
    @Body() body: WorkLeaveManualObservationDto,
    @Req() req: Request,
  ): Promise<WLRes.StaffWorkLeaveTimeObservationResponseDto> {
    return recordManualObservation(this.ctx.deps, actorOf(req), body);
  }

  @Post('time-observations/qr')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation(Docs.QR_OPERATION)
  @ApiUnprocessableEntityResponse(Docs.QR_UNPROCESSABLE_ENTITY)
  @ApiResponse(Docs.QR_RESPONSE_201)
  qr(@Body() body: WorkLeaveQrObservationDto, @Req() req: Request) {
    return recordQrObservation(this.ctx.deps, actorOf(req), body);
  }

  @Post('time-observations/card')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation(Docs.CARD_OPERATION)
  @ApiUnprocessableEntityResponse(Docs.CARD_UNPROCESSABLE_ENTITY)
  @ApiResponse(Docs.CARD_RESPONSE_201)
  card(@Body() body: WorkLeaveCardObservationDto, @Req() req: Request) {
    return recordCardObservation(this.ctx.deps, actorOf(req), body);
  }

  @Post('time-observations/location')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation(Docs.LOCATION_OPERATION)
  @ApiCreatedResponse(Docs.LOCATION_CREATED)
  location(
    @Body() body: WorkLeaveRestrictedObservationDto,
    @Req() req: Request,
  ): Promise<WLRes.StaffWorkLeaveTimeObservationResponseDto> {
    return recordRestrictedObservation(
      this.ctx.deps,
      actorOf(req),
      'LOCATION',
      body,
    );
  }

  @Post('time-observations/biometric')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation(Docs.BIOMETRIC_OPERATION)
  @ApiCreatedResponse(Docs.BIOMETRIC_CREATED)
  biometric(
    @Body() body: WorkLeaveRestrictedObservationDto,
    @Req() req: Request,
  ): Promise<WLRes.StaffWorkLeaveTimeObservationResponseDto> {
    return recordRestrictedObservation(
      this.ctx.deps,
      actorOf(req),
      'BIOMETRIC',
      body,
    );
  }

  @Get('time-observations/days')
  @ApiOperation(Docs.DAYS_OPERATION)
  @ApiOkResponse(Docs.DAYS_OK)
  days(
    @Query() query: WorkLeaveDayQueryDto,
    @Req() req: Request,
  ): Promise<WLRes.StaffWorkLeaveDaysResponseDto> {
    return readDays(this.ctx.deps, actorOf(req), query);
  }

  @Get('capture-capabilities/:organizationId')
  @ApiOperation(Docs.CAPABILITIES_OPERATION)
  @ApiOkResponse(Docs.CAPABILITIES_OK)
  capabilities(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Req() req: Request,
  ): Promise<WLRes.StaffWorkLeaveCaptureCapabilitiesResponseDto> {
    return readCaptureCapabilities(this.ctx.deps, actorOf(req), organizationId);
  }
}
