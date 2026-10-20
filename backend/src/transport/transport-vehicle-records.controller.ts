import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { VehicleRecordsResponseDto } from './dto/transport-trips.dto';
import { TRANSPORT_VEHICLE_LIST_ROLES } from './transport-read-organization-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { TransportUnavailableResponse } from './transport-conflict-response.swagger';
import { TransportByIdErrors } from './transport-client-error-response.swagger';
import { TransportTenantScopedApi } from './transport-tenant-controller.swagger';

/**
 * FR-013/FR-014: the records status of ONE existing vehicle - "records
 * complete" or "records incomplete", never "safe". The status is computed from
 * the evidence rows and the school's policy on every read, never stored.
 */
@TransportTenantScopedApi()
@Controller('transport/vehicles')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportVehicleRecordsController {
  constructor(private readonly transportService: TransportService) {}

  @Get(':id/records')
  @Roles(...TRANSPORT_VEHICLE_LIST_ROLES)
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Records status of one vehicle (records complete / incomplete)',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiOkResponse({ type: VehicleRecordsResponseDto })
  @TransportUnavailableResponse()
  @TransportByIdErrors('Vehicle')
  records(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenant = requireTenantId(req.user?.tenant_id);
    return this.transportService.getVehicleRecords(
      id,
      tenant,
      requireActorId(req.user?.sub),
    );
  }
}
