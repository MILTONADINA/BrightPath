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
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiExtension,
} from '@nestjs/swagger';
import { Request } from 'express';
import { LibraryService } from './library.service';
import { LIBRARY_ROUTE_GUARDS } from './library-route-guards';
import { RequireLibraryCapability } from './library-capability.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateBookDto, UpdateBookDto } from './dto/library.dto';
import { LibraryBookListQueryDto } from './dto/library-list-query.dto';
import { LIBRARY_CAPABILITIES } from '../common/capabilities/library.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { LibraryStatsResponse } from './library-money.swagger';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('library')
@UseGuards(...LIBRARY_ROUTE_GUARDS)
@ApiExtension('x-library-capabilities', [...LIBRARY_CAPABILITIES])
export class LibraryController {
  constructor(
    private readonly libraryService: LibraryService,
    private readonly prisma: PrismaService,
  ) {}
  // ========== BOOKS ==========
  @Post('books')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.catalogue.write')
  @ApiOperation({ summary: 'Add a new book to the library' })
  @ApiResponse({ status: 201, description: 'Book created' })
  async createBook(@Body() data: CreateBookDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    // Derive an unambiguous actor school when omitted; the service validates an
    // explicit school against both the tenant and the actor's role scope.
    const organizationId =
      data.organization_id ??
      (await resolveActorCapabilityOrganizationId(
        this.prisma,
        tenantId,
        requireActorId(req.user?.sub),
        ['admin', 'librarian'],
      ));
    return this.libraryService.createBook(
      { ...data, organization_id: organizationId, tenant_id: tenantId },
      requireActorId(req.user?.sub),
    );
  }

  @Get('books')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'List books with optional filters' })
  @ApiResponse({ status: 200, description: 'List of books' })
  findAllBooks(@Req() req: Request, @Query() query: LibraryBookListQueryDto) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.libraryService.findAllBooks(
      tenantId,
      requireActorId(req.user?.sub),
      {
        category: query.category,
        available:
          query.available === 'true'
            ? true
            : query.available === 'false'
              ? false
              : undefined,
        search: query.search,
      },
    );
  }

  @Get('books/:id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get book details by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findBook(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.libraryService.findBookById(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Patch('books/:id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.catalogue.write')
  @ApiOperation({ summary: 'Update a book' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateBook(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateBookDto,
    @Req() req: Request,
  ) {
    return this.libraryService.updateBook(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      data,
    );
  }

  @Delete('books/:id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.catalogue.write')
  @ApiOperation({ summary: 'Delete a book from the library' })
  @ApiParam({ name: 'id', format: 'uuid' })
  deleteBook(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.libraryService.deleteBook(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  // ========== STATS ==========
  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.PRINCIPAL)
  @LibraryStatsResponse()
  getStats(@Req() req: Request) {
    return this.libraryService.getLibraryStats(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }
}
