import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
} from '@nestjs/swagger';
import { Request } from 'express';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateDriverDto, UpdateDriverDto } from './dto/transport.dto';
import { TransportDriverRowDto } from './dto/transport-driver-response.dto';
import {
  TransportDriverDetailDto,
  TransportDriverPageResponseDto,
} from './dto/transport-fleet-response.dto';
import { ListTransportDriversQueryDto } from './dto/list-transport-drivers-query.dto';
import { TRANSPORT_DRIVER_LIST_ROLES } from './transport-read-organization-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import {
  TransportConflictResponse,
  TransportDeleteResponse,
} from './transport-conflict-response.swagger';
import {
  TransportByIdErrors,
  TransportNotFoundResponse,
  TransportValidationResponse,
} from './transport-client-error-response.swagger';
import { TransportTenantScopedApi } from './transport-tenant-controller.swagger';

@TransportTenantScopedApi()
@Controller('transport')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportDriversController {
  constructor(private readonly transportService: TransportService) {}

  // ========== DRIVERS ==========
  @Post('drivers')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a driver' })
  @ApiCreatedResponse({ type: TransportDriverRowDto })
  @TransportValidationResponse()
  @TransportNotFoundResponse('Organization or staff member')
  @TransportConflictResponse('referenceChanged')
  createDriver(@Body() data: CreateDriverDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.transportService.createDriver(
      { ...data, tenant_id: tenantId },
      requireActorId(req.user?.sub),
    );
  }

  // national_id is PII (VarChar 100) selected by the service; restrict driver
  // reads to ADMIN/PRINCIPAL, mirroring the write-path gating (no TEACHER).
  @Get('drivers')
  @Roles(...TRANSPORT_DRIVER_LIST_ROLES)
  @ApiOperation({ summary: 'List all drivers' })
  @ApiOkResponse({ type: TransportDriverPageResponseDto })
  @TransportValidationResponse()
  findAllDrivers(
    @Req() req: Request,
    @Query()
    query: ListTransportDriversQueryDto = new ListTransportDriversQueryDto(),
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.transportService.findAllDrivers(
      tenantId,
      requireActorId(req.user?.sub),
      {
        status: query.status,
        search: query.search,
        page: query.page,
        limit: query.limit,
      },
    );
  }

  @Get('drivers/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get driver by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiOkResponse({ type: TransportDriverDetailDto })
  @TransportByIdErrors('Driver')
  findDriver(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.transportService.findDriverById(
      id,
      tenantId,
      requireActorId(req.user?.sub),
    );
  }

  @Patch('drivers/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a driver' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiOkResponse({ type: TransportDriverRowDto })
  @TransportByIdErrors('Driver')
  @TransportConflictResponse('referenceChanged')
  updateDriver(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateDriverDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.transportService.updateDriver(
      id,
      tenantId,
      data,
      requireActorId(req.user?.sub),
    );
  }

  @Delete('drivers/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a driver' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @TransportDeleteResponse('Driver deleted', 'driverHasHistory')
  @TransportByIdErrors('Driver')
  deleteDriver(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.transportService.deleteDriver(
      id,
      tenantId,
      requireActorId(req.user?.sub),
    );
  }
}
