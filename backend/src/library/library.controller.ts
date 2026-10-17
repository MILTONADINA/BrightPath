import { LibraryPageResponse } from './library-page.swagger';
import { ListLegacyLibraryBooksQueryDto } from './dto/library-list-query.dto';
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
import {
  CreateBookDto,
  CreateLibraryTitleDto,
  RegisterLibraryCopyDto,
  RetireLibraryCopyDto,
  ReviseLibraryTitleDto,
  UpdateBookDto,
} from './dto/library.dto';
import * as R from './dto/library-money-response.dto';
import { LIB_CAP } from './library-organization-scope.helper';
import { libraryActor } from './library.helper';
import { LibraryRoute, LibraryStatsResponse } from './library-money.swagger';

const who = (req: Request) =>
  [req.user?.tenant_id ?? '', req.user?.sub ?? ''] as const;

@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@Controller('library')
@UseGuards(SupabaseGuard, RolesGuard)
export class LibraryController {
  constructor(private readonly libraryService: LibraryService) {}

  @Post('books')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({ summary: 'Add a new book to the library' })
  @ApiResponse({ status: 201, description: 'Book created' })
  async createBook(@Body() data: CreateBookDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.libraryService.createBook(
      { ...data, tenant_id: tenantId },
      req.user?.sub ?? '',
    );
  }
  @Get('books')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'List books with optional filters' })
  @ApiQuery({ name: 'category', required: false })
  @ApiQuery({ name: 'available', required: false, enum: ['true', 'false'] })
  @ApiQuery({ name: 'search', required: false })
  @LibraryPageResponse(R.LibraryBookResponseDto)
  findAllBooks(
    @Req() req: Request,
    @Query('category') category?: string,
    @Query('available') available?: string,
    @Query('search') search?: string,
    @Query() query: ListLegacyLibraryBooksQueryDto = {},
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.findAllBooks(tenantId, req.user?.sub ?? '', {
      ...query,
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
    return this.libraryService.findBookById(id, ...who(req));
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
    return this.libraryService.updateBook(id, ...who(req), data);
  }
  @Delete('books/:id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({ summary: 'Delete a book from the library' })
  @ApiParam({ name: 'id', format: 'uuid' })
  deleteBook(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.libraryService.deleteBook(id, ...who(req));
  }
  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.PRINCIPAL)
  @LibraryStatsResponse()
  getStats(@Req() req: Request) {
    return this.libraryService.getLibraryStats(...who(req));
  }

  @Post('titles')
  @LibraryRoute(LIB_CAP.title, 'Create a title', R.LibraryTitleResponseDto)
  createTitle(@Body() dto: CreateLibraryTitleDto, @Req() req: Request) {
    return this.libraryService.createTitle(libraryActor(req), dto);
  }
  @Patch('titles/:id')
  @LibraryRoute(LIB_CAP.title, 'Revise a title', R.LibraryTitleResponseDto, {
    status: 'ok',
  })
  reviseTitle(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviseLibraryTitleDto,
    @Req() req: Request,
  ) {
    return this.libraryService.reviseTitle(libraryActor(req), id, dto);
  }
  @Post('copies')
  @LibraryRoute(LIB_CAP.copy, 'Register a copy', R.LibraryCopyResponseDto)
  registerCopy(@Body() dto: RegisterLibraryCopyDto, @Req() req: Request) {
    return this.libraryService.registerCopy(libraryActor(req), dto);
  }
  @Post('copies/:id/retire')
  @LibraryRoute(LIB_CAP.copy, 'Retire a copy', R.LibraryCopyResponseDto)
  retireCopy(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RetireLibraryCopyDto,
    @Req() req: Request,
  ) {
    return this.libraryService.retireCopy(libraryActor(req), id, dto);
  }
}
