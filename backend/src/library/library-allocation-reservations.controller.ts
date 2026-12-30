import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExtension,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { LibraryAllocationReservationsService } from './library-allocation-reservations.service';
import { LIBRARY_ROUTE_GUARDS } from './library-route-guards';
import { RequireLibraryCapability } from './library-capability.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CancelAllocationDto,
  LibraryReservationPolicyPublishDto,
  ReserveAllocationDto,
} from './dto/library-allocation-reservation.dto';
import { LIBRARY_CAPABILITIES } from '../common/capabilities/library.capabilities';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import {
  LibraryReservationPolicyVersionView,
  LibraryReservationView,
} from './dto/library-write-response.dto';

/**
 * US-23.4 / FR-019. The allocation reservation routes sit behind the library
 * release gate (FR-005) like every library route, so they answer 404 until a
 * release profile enables the row.
 */
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('library/allocation-reservations')
@UseGuards(...LIBRARY_ROUTE_GUARDS)
@ApiExtension('x-library-capabilities', [...LIBRARY_CAPABILITIES])
export class LibraryAllocationReservationsController {
  constructor(
    private readonly reservations: LibraryAllocationReservationsService,
  ) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.reserve')
  @ApiOperation({
    summary: 'Reserve one copy or licence allocation without a handover',
  })
  @ApiResponse({
    status: 201,
    type: LibraryReservationView,
    description: 'Reservation created',
  })
  @ApiResponse({
    status: 409,
    description:
      'Copy unavailable or on loan, licence capacity taken, or intent reused',
  })
  @ApiResponse({ status: 410, description: 'Licence has expired' })
  @ApiResponse({
    status: 422,
    description: 'No reservation policy is published for the school',
  })
  reserve(@Body() data: ReserveAllocationDto, @Req() req: Request) {
    return this.reservations.reserve(
      data,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Post('policies')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.reserve')
  @ApiOperation({
    summary: 'Publish the next reservation hold policy version of a school',
  })
  @ApiResponse({
    status: 201,
    type: LibraryReservationPolicyVersionView,
    description: 'Policy version published',
  })
  @ApiResponse({
    status: 409,
    description: 'Concurrent publish or intent reused',
  })
  publishPolicy(
    @Body() data: LibraryReservationPolicyPublishDto,
    @Req() req: Request,
  ) {
    return this.reservations.publishPolicy(
      data,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Post(':id/cancel')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.reserve')
  @ApiOperation({ summary: 'Cancel an active allocation reservation once' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: LibraryReservationView,
    description: 'Reservation cancelled',
  })
  @ApiResponse({
    status: 409,
    description: 'Reservation is no longer active, or intent reused',
  })
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: CancelAllocationDto,
    @Req() req: Request,
  ) {
    return this.reservations.cancel(
      id,
      data,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }
}
