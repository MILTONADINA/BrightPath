import { requireActorId } from '../common/require-actor-id';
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
} from '@nestjs/common';
import { ApiOperation, ApiParam } from '@nestjs/swagger';
import { Request } from 'express';
import { requireTenantId } from '../common/require-tenant-id';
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
import { LibraryBookDeleteResponseDto } from './dto/library-book-delete-response.dto';
import * as R from './dto/library-money-response.dto';
import { LIB_CAP } from './library-organization-scope.helper';
import { libraryActor } from './library.helper';
import {
  LibraryApi,
  LibraryOperation,
  LibraryRoute,
  LibraryStatsResponse,
} from './library-money.swagger';

const who = (req: Request) =>
  [requireTenantId(req.user?.tenant_id), requireActorId(req.user?.sub)] as const;

@LibraryApi()
@Controller('library')
@UseGuards(SupabaseGuard, RolesGuard)
export class LibraryController {
  constructor(private readonly libraryService: LibraryService) {}

  @Post('books')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @LibraryOperation('Add a new book to the library', R.LibraryBookResponseDto)
  async createBook(@Body() data: CreateBookDto, @Req() req: Request) {
    const [tenant_id, actor] = who(req);
    return this.libraryService.createBook({ ...data, tenant_id }, actor);
  }
  @Get('books')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'List books with optional filters' })
  @LibraryPageResponse(R.LibraryBookResponseDto)
  findAllBooks(
    @Req() req: Request,
    @Query() query: ListLegacyLibraryBooksQueryDto = {},
  ) {
    const { available, ...rest } = query;
    return this.libraryService.findAllBooks(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      {
        ...rest,
        available:
          available === 'true'
            ? true
            : available === 'false'
              ? false
              : undefined,
      },
    );
  }
  @Get('books/:id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER, UserRole.STUDENT)
  @LibraryOperation('Get book details by ID', R.LibraryBookResponseDto, 'ok')
  @ApiParam({ name: 'id', format: 'uuid' })
  findBook(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.libraryService.findBookById(id, ...who(req));
  }
  @Patch('books/:id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @LibraryOperation('Update a book', R.LibraryBookResponseDto, 'ok')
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
  @LibraryOperation(
    'Delete a book from the library',
    LibraryBookDeleteResponseDto,
    'ok',
  )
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
    idParam: true,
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
  @LibraryRoute(LIB_CAP.copy, 'Retire a copy', R.LibraryCopyResponseDto, {
    idParam: true,
  })
  retireCopy(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RetireLibraryCopyDto,
    @Req() req: Request,
  ) {
    return this.libraryService.retireCopy(libraryActor(req), id, dto);
  }
}
