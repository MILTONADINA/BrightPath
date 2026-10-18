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
  ApiQuery,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { LibraryService } from './library.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateBookDto, UpdateBookDto } from './dto/library.dto';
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
@UseGuards(SupabaseGuard, RolesGuard)
export class LibraryController {
  constructor(
    private readonly libraryService: LibraryService,
    private readonly prisma: PrismaService,
  ) {}
  // ========== BOOKS ==========
  @Post('books')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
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
  @ApiQuery({ name: 'category', required: false })
  @ApiQuery({ name: 'available', required: false, enum: ['true', 'false'] })
  @ApiQuery({ name: 'search', required: false })
  @ApiResponse({ status: 200, description: 'List of books' })
  findAllBooks(
    @Req() req: Request,
    @Query('category') category?: string,
    @Query('available') available?: string,
    @Query('search') search?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.libraryService.findAllBooks(
      tenantId,
      requireActorId(req.user?.sub),
      {
        category,
        available:
          available === 'true'
            ? true
            : available === 'false'
              ? false
              : undefined,
        search,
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
