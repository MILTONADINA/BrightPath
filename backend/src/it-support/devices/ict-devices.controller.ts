import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ICT_REQUIREMENT_ROW } from '../../common/capabilities/ict-support.capabilities';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../../common/request-identity';
import * as dtos from './dto/ict-devices.dto';
import { ictIdempotencyKeyRequired } from './ict-devices-errors';
import {
  IctDevicesReleaseGuard,
  IctReleaseOperation,
} from './ict-devices-release.guard';
import type { IctActor } from './ict-devices-scope.helper';
import { IctDevicesService } from './ict-devices.service';
import * as doc from './ict-devices.controller.swagger';

const WRITE_THROTTLE = { long: { limit: 30, ttl: 60_000 } };

function actorOf(req: AuthenticatedRequest): IctActor {
  // Tenant and actor come only from the verified session, never from a body.
  // An impersonated session is refused before any grant read.
  return {
    tenantId: requestTenantId(req),
    actorId: requestGrantPrincipalId(req),
  };
}

function requireIdempotencyKey(standard?: string, legacy?: string): void {
  const key = standard ?? legacy;
  if (typeof key !== 'string' || key.trim().length === 0)
    throw ictIdempotencyKeyRequired();
}

/**
 * Device inventory with custody history (BP-ICT-DEVICE-INVENTORY-001). Not in
 * FIRST_SCHOOL_PORTAL_V1: the release marker answers 404
 * RELEASE.OPERATION.DISABLED before authentication or any domain read.
 */
@ApiTags('IT Support')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse(doc.CLASS_UNAUTHORIZED)
@ApiForbiddenResponse(doc.CLASS_FORBIDDEN)
@ApiNotFoundResponse(doc.CLASS_NOT_FOUND)
@ApiTooManyRequestsResponse(doc.CLASS_TOO_MANY)
@IctReleaseOperation(ICT_REQUIREMENT_ROW.DEVICE)
@UseGuards(IctDevicesReleaseGuard, SupabaseGuard)
@Controller('it-support/devices')
export class IctDevicesController {
  constructor(private readonly devices: IctDevicesService) {}

  @Get()
  @ApiOperation(doc.LIST_DEVICES_OPERATION)
  @ApiOkResponse(doc.LIST_DEVICES_OK)
  @ApiBadRequestResponse(doc.QUERY_BAD_REQUEST)
  listDevices(
    @Request() req: AuthenticatedRequest,
    @Query() query: dtos.IctDeviceListQueryDto,
  ) {
    return this.devices.listDevices(actorOf(req), query);
  }

  @Post()
  @HttpCode(201)
  @Throttle(WRITE_THROTTLE)
  @ApiOperation(doc.REGISTER_DEVICE_OPERATION)
  @ApiHeader(doc.IDEMPOTENCY_KEY_HEADER)
  @ApiCreatedResponse(doc.REGISTER_DEVICE_CREATED)
  @ApiBadRequestResponse(doc.WRITE_BAD_REQUEST)
  @ApiConflictResponse(doc.REGISTER_DEVICE_CONFLICT)
  registerDevice(
    @Request() req: AuthenticatedRequest,
    @Body() dto: dtos.IctDeviceRegisterDto,
    @Headers('idempotency-key') key?: string,
    @Headers('x-idempotency-key') legacyKey?: string,
  ) {
    requireIdempotencyKey(key, legacyKey);
    return this.devices.registerDevice(actorOf(req), dto);
  }

  @Patch(':deviceId')
  @Throttle(WRITE_THROTTLE)
  @ApiOperation(doc.CORRECT_CUSTODY_OPERATION)
  @ApiHeader(doc.IDEMPOTENCY_KEY_HEADER)
  @ApiOkResponse(doc.CORRECT_CUSTODY_OK)
  @ApiBadRequestResponse(doc.WRITE_BAD_REQUEST)
  @ApiConflictResponse(doc.CORRECT_CUSTODY_CONFLICT)
  correctCustody(
    @Request() req: AuthenticatedRequest,
    @Param('deviceId', new ParseUUIDPipe()) deviceId: string,
    @Body() dto: dtos.IctDeviceCustodyCorrectionDto,
    @Headers('idempotency-key') key?: string,
    @Headers('x-idempotency-key') legacyKey?: string,
  ) {
    requireIdempotencyKey(key, legacyKey);
    return this.devices.correctCustody(actorOf(req), deviceId, dto);
  }

  @Get(':deviceId/custody-events')
  @ApiOperation(doc.LIST_CUSTODY_EVENTS_OPERATION)
  @ApiOkResponse(doc.LIST_CUSTODY_EVENTS_OK)
  @ApiBadRequestResponse(doc.QUERY_BAD_REQUEST)
  listCustodyEvents(
    @Request() req: AuthenticatedRequest,
    @Param('deviceId', new ParseUUIDPipe()) deviceId: string,
    @Query() query: dtos.IctDeviceListQueryDto,
  ) {
    return this.devices.listCustodyEvents(actorOf(req), deviceId, query);
  }
}
