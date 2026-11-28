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
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { LibraryTitlesService } from './library-titles.service';
import { LIBRARY_ROUTE_GUARDS } from './library-route-guards';
import { RequireLibraryCapability } from './library-capability.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateLibraryTitleDto,
  LibraryTitleDetailDto,
  LibraryTitleRecordDto,
  UpdateLibraryTitleDto,
} from './dto/library-title.dto';
import type { library_titles } from '@prisma/client';
import type { LibraryTitleAvailability } from './library-title-availability.helper';
import { LIBRARY_CAPABILITIES } from '../common/capabilities/library.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { requireTenantId } from '../common/require-tenant-id';
import { LibraryCursorListQueryDto } from './dto/library-cursor-list.dto';
import { requireActorId } from '../common/require-actor-id';
import { LibraryTitlePageView } from './dto/library-write-response.dto';

/**
 * US-23.1 / BP-LIBRARY-CATALOGUE-001. Title routes sit behind the same release
 * gate as every library route (FR-005): no library row is released, so these
 * routes answer 404 until an approved profile enables the row.
 */
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('library/titles')
@UseGuards(...LIBRARY_ROUTE_GUARDS)
@ApiExtension('x-library-capabilities', [...LIBRARY_CAPABILITIES])
export class LibraryTitlesController {
  constructor(
    private readonly titles: LibraryTitlesService,
    private readonly prisma: PrismaService,
  ) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.catalogue.write')
  @ApiOperation({ summary: 'Create a bibliographic title (no copies created)' })
  @ApiResponse({
    status: 201,
    type: LibraryTitleRecordDto,
    description: 'Title created',
  })
  async createTitle(@Body() data: CreateLibraryTitleDto, @Req() req: Request) {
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
    return this.titles.createTitle(
      { ...data, organization_id: organizationId },
      tenantId,
      actorId,
    );
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({ summary: 'List bibliographic titles (cursor page, max 100)' })
  @ApiResponse({
    status: 200,
    type: LibraryTitlePageView,
    description: 'A page of titles with its cursor',
  })
  listTitles(@Query() query: LibraryCursorListQueryDto, @Req() req: Request) {
    return this.titles.listTitles(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      query,
    );
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({ summary: 'Get a bibliographic title by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: LibraryTitleDetailDto })
  getTitle(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ): Promise<library_titles & LibraryTitleAvailability> {
    return this.titles.getTitle(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.catalogue.write')
  @ApiOperation({
    summary:
      'Revise bibliographic fields of a title (no copy or licence change)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: LibraryTitleRecordDto })
  updateTitle(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateLibraryTitleDto,
    @Req() req: Request,
  ): Promise<library_titles> {
    return this.titles.updateTitle(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      data,
    );
  }
}
