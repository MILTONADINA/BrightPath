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
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { LibraryService } from './library.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateBookDto, UpdateBookDto } from './dto/library.dto';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantOrganizationId } from '../common/organization-tenant-guard';

@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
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
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    // organization_id is server-derived from the caller's tenant when the client
    // does not supply one (mirrors the tenant_id pattern). The service validates
    // an explicitly-supplied org against the tenant.
    const organizationId =
      data.organization_id ??
      (await resolveTenantOrganizationId(this.prisma, tenantId));
    return this.libraryService.createBook({
      ...data,
      organization_id: organizationId,
      tenant_id: tenantId,
    });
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
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.findAllBooks(tenantId, {
      category,
      available:
        available === 'true' ? true : available === 'false' ? false : undefined,
      search,
    });
  }

  @Get('books/:id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get book details by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findBook(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.libraryService.findBookById(id, req.user?.tenant_id ?? '');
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
    return this.libraryService.updateBook(id, req.user?.tenant_id ?? '', data);
  }

  @Delete('books/:id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({ summary: 'Delete a book from the library' })
  @ApiParam({ name: 'id', format: 'uuid' })
  deleteBook(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.libraryService.deleteBook(id, req.user?.tenant_id ?? '');
  }

  // ========== STATS ==========
  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get library statistics' })
  getStats(@Req() req: Request) {
    return this.libraryService.getLibraryStats(req.user?.tenant_id ?? '');
  }
}
