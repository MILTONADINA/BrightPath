import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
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
import { LibraryLicencesService } from './library-licences.service';
import { LIBRARY_ROUTE_GUARDS } from './library-route-guards';
import { RequireLibraryCapability } from './library-capability.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  ChangeLibraryLicenceDto,
  RegisterLibraryLicenceDto,
} from './dto/library-licence.dto';
import { LibraryCursorListQueryDto } from './dto/library-cursor-list.dto';
import { LIBRARY_CAPABILITIES } from '../common/capabilities/library.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import {
  LibraryLicencePageView,
  LibraryLicenceView,
} from './dto/library-write-response.dto';

/**
 * US-23.3 / BP-LIBRARY-LICENCE-REGISTER-001. Licence register and change routes
 * sit behind the library release gate (FR-005) like every library route.
 */
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('library/licences')
@UseGuards(...LIBRARY_ROUTE_GUARDS)
@ApiExtension('x-library-capabilities', [...LIBRARY_CAPABILITIES])
export class LibraryLicencesController {
  constructor(
    private readonly licences: LibraryLicencesService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({ summary: 'List digital licences (cursor page, max 100)' })
  @ApiResponse({
    status: 200,
    type: LibraryLicencePageView,
    description:
      'A page of licences with its cursor; each row carries active_seats (seats granted and not released)',
  })
  listLicences(@Query() query: LibraryCursorListQueryDto, @Req() req: Request) {
    return this.licences.listLicences(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      query,
    );
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.licence.write')
  @ApiOperation({
    summary: 'Register a digital licence under its exact entitlement',
  })
  @ApiResponse({
    status: 201,
    type: LibraryLicenceView,
    description: 'Licence registered',
  })
  @ApiResponse({ status: 409, description: 'Entitlement already registered' })
  async registerLicence(
    @Body() data: RegisterLibraryLicenceDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    const organizationId =
      data.organization_id ??
      (await resolveActorCapabilityOrganizationId(
        this.prisma,
        tenantId,
        actorId,
        ['admin', 'librarian'],
      ));
    return this.licences.registerLicence(
      { ...data, organization_id: organizationId },
      tenantId,
      actorId,
    );
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.licence.write')
  @ApiOperation({
    summary: 'Change a licence concurrency limit or expiry at the version read',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 409,
    description: 'Stale version or limit below active seats',
  })
  @ApiResponse({
    status: 200,
    type: LibraryLicenceView,
    description: 'OK',
  })
  changeLicence(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: ChangeLibraryLicenceDto,
    @Req() req: Request,
  ) {
    return this.licences.changeLicence(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      data,
    );
  }
}
