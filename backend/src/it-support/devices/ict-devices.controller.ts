import { Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Request, UseGuards } from '@nestjs/common';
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
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import {
  IctCustodyEventPageDto,
  IctDeviceCustodyCorrectionDto,
  IctDeviceListQueryDto,
  IctDeviceMutationResultDto,
  IctDevicePageDto,
  IctDeviceRegisterDto,
} from './dto/ict-devices.dto';
import { ictIdempotencyKeyRequired } from './ict-devices-errors';
import { IctDevicesReleaseGuard, IctReleaseOperation } from './ict-devices-release.guard';
import type { IctActor } from './ict-devices-scope.helper';
import { IctDevicesService } from './ict-devices.service';

const WRITE_THROTTLE = { long: { limit: 30, ttl: 60_000 } };

function actorOf(req: AuthenticatedRequest): IctActor {
  // Tenant and actor come only from the verified session, never from a body.
  return { tenantId: requireTenantId(req.user?.tenant_id), actorId: requireActorId(req.user?.sub) };
}

function requireIdempotencyKey(standard?: string, legacy?: string): void {
  const key = standard ?? legacy;
  if (typeof key !== 'string' || key.trim().length === 0) throw ictIdempotencyKeyRequired();
}

/**
 * Device inventory with custody history (BP-ICT-DEVICE-INVENTORY-001). Not in
 * FIRST_SCHOOL_PORTAL_V1: the release marker answers 404
 * RELEASE.OPERATION.DISABLED before authentication or any domain read.
 */
@ApiTags('IT Support')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'No session' })
@ApiForbiddenResponse({ description: 'Capability missing for the leaf (no resource detail)' })
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED, or ICT.RESOURCE.NOT_FOUND (uniform)' })
@ApiTooManyRequestsResponse({ description: 'Throttled; no effect' })
@IctReleaseOperation(ICT_REQUIREMENT_ROW.DEVICE)
@UseGuards(IctDevicesReleaseGuard, SupabaseGuard)
@Controller('it-support/devices')
export class IctDevicesController {
  constructor(private readonly devices: IctDevicesService) {}

  @Get()
  @ApiOperation({ summary: 'List devices (minimized, keyset-paged)', operationId: 'ictDeviceList' })
  @ApiOkResponse({ type: IctDevicePageDto })
  @ApiBadRequestResponse({ description: 'Invalid query or cursor' })
  listDevices(@Request() req: AuthenticatedRequest, @Query() query: IctDeviceListQueryDto) {
    return this.devices.listDevices(actorOf(req), query);
  }

  @Post()
  @HttpCode(201)
  @Throttle(WRITE_THROTTLE)
  @ApiOperation({ summary: 'Register a device (ZERO_OR_ONE by intent_id)', operationId: 'ictDeviceRegister' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse({ type: IctDeviceMutationResultDto })
  @ApiBadRequestResponse({ description: 'Validation failed or Idempotency-Key missing' })
  @ApiConflictResponse({ description: 'ICT.ASSET_TAG.CONFLICT or ICT.INTENT.CONFLICT' })
  registerDevice(
    @Request() req: AuthenticatedRequest,
    @Body() dto: IctDeviceRegisterDto,
    @Headers('idempotency-key') key?: string,
    @Headers('x-idempotency-key') legacyKey?: string,
  ) {
    requireIdempotencyKey(key, legacyKey);
    return this.devices.registerDevice(actorOf(req), dto);
  }

  @Patch(':deviceId')
  @Throttle(WRITE_THROTTLE)
  @ApiOperation({ summary: 'Correct custody (appends a custody event; compare-and-set)', operationId: 'ictDeviceCorrectCustody' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOkResponse({ type: IctDeviceMutationResultDto })
  @ApiBadRequestResponse({ description: 'Validation failed or Idempotency-Key missing' })
  @ApiConflictResponse({ description: 'ICT.VERSION.CONFLICT (latest custodian in details) or ICT.INTENT.CONFLICT' })
  correctCustody(
    @Request() req: AuthenticatedRequest,
    @Param('deviceId', new ParseUUIDPipe()) deviceId: string,
    @Body() dto: IctDeviceCustodyCorrectionDto,
    @Headers('idempotency-key') key?: string,
    @Headers('x-idempotency-key') legacyKey?: string,
  ) {
    requireIdempotencyKey(key, legacyKey);
    return this.devices.correctCustody(actorOf(req), deviceId, dto);
  }

  @Get(':deviceId/custody-events')
  @ApiOperation({ summary: 'Ordered custody history of one device', operationId: 'ictDeviceCustodyEvents' })
  @ApiOkResponse({ type: IctCustodyEventPageDto })
  @ApiBadRequestResponse({ description: 'Invalid query or cursor' })
  listCustodyEvents(
    @Request() req: AuthenticatedRequest,
    @Param('deviceId', new ParseUUIDPipe()) deviceId: string,
    @Query() query: IctDeviceListQueryDto,
  ) {
    return this.devices.listCustodyEvents(actorOf(req), deviceId, query);
  }
}
