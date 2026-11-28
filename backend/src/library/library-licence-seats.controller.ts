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
  ApiCreatedResponse,
  ApiExtension,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { LibraryLicenceSeatsService } from './library-licence-seats.service';
import { LIBRARY_ROUTE_GUARDS } from './library-route-guards';
import { RequireLibraryCapability } from './library-capability.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  GrantLicenceSeatDto,
  LibraryLicenceSeatDto,
  ReleaseLicenceSeatDto,
} from './dto/library-licence.dto';
import type { library_licence_seats } from '@prisma/client';
import { LIBRARY_CAPABILITIES } from '../common/capabilities/library.capabilities';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * US-23.3 / BP-LIBRARY-LICENCE-REGISTER-001 (FR-016). Seat grant is refused on an
 * expired or exhausted licence; seat release is never refused for expiry.
 * Both routes sit behind the library release gate (FR-005).
 */
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('library/licences')
@UseGuards(...LIBRARY_ROUTE_GUARDS)
@ApiExtension('x-library-capabilities', [...LIBRARY_CAPABILITIES])
export class LibraryLicenceSeatsController {
  constructor(private readonly seats: LibraryLicenceSeatsService) {}

  @Post(':id/seats')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.licence.write')
  @ApiOperation({ summary: 'Grant one concurrent seat on an active licence' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: LibraryLicenceSeatDto,
    description: 'Seat granted',
  })
  @ApiResponse({
    status: 403,
    description: 'Licence not active or seats exhausted',
  })
  grantSeat(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: GrantLicenceSeatDto,
    @Req() req: Request,
  ) {
    return this.seats.grantSeat(
      id,
      data.holder_id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      data.intent_id,
    );
  }

  @Post('seats/:seatId/release')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.licence.write')
  @ApiOperation({
    summary: 'Release a seat; allowed on expired or exhausted licences',
  })
  @ApiParam({ name: 'seatId', format: 'uuid' })
  @ApiCreatedResponse({ type: LibraryLicenceSeatDto })
  releaseSeat(
    @Param('seatId', ParseUUIDPipe) seatId: string,
    @Body() data: ReleaseLicenceSeatDto,
    @Req() req: Request,
  ): Promise<library_licence_seats> {
    return this.seats.releaseSeat(
      seatId,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      data.intent_id,
    );
  }
}
