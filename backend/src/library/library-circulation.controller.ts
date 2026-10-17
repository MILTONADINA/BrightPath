import { LibraryBorrowingPageResponse } from './library-page.swagger';
import { ListLegacyLibraryBorrowingsQueryDto } from './dto/library-list-query.dto';
import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
  ParseEnumPipe,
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
  BorrowBookDto,
  ChangeLibraryLicenceDto,
  CommitLibraryLoanDto,
  RecordLibraryReturnDto,
  RegisterLibraryLicenceDto,
} from './dto/library.dto';
import * as R from './dto/library-money-response.dto';
import {
  LibraryBorrowerType,
  LibraryBorrowingStatus,
} from './library-query.enums';
import { LIB_CAP } from './library-organization-scope.helper';
import { LegacyCirculationRoute } from './library-circulation-mode.guard';
import { libraryActor } from './library.helper';
import { requireLibraryTenantId } from './library-require-tenant.helper';
import { LibraryRoute, LibraryReturnResponse } from './library-money.swagger';
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@Controller('library')
@UseGuards(SupabaseGuard, RolesGuard)
export class LibraryCirculationController {
  constructor(private readonly libraryService: LibraryService) {}
  @Post('borrow')
  @LegacyCirculationRoute()
  @ApiOperation({ summary: 'Issue a book to a borrower' })
  @ApiResponse({ status: 201, description: 'Book issued' })
  borrowBook(@Body() data: BorrowBookDto, @Req() req: Request) {
    return this.libraryService.borrowBook({
      ...data,
      tenantId: requireLibraryTenantId(req.user?.tenant_id),
      issuedBy: req.user?.sub ?? '',
    });
  }
  @Post('return/:borrowingId')
  @LegacyCirculationRoute()
  @LibraryReturnResponse()
  @ApiParam({ name: 'borrowingId', format: 'uuid' })
  returnBook(
    @Param('borrowingId', ParseUUIDPipe) borrowingId: string,
    @Req() req: Request,
  ) {
    return this.libraryService.returnBook(
      borrowingId,
      requireLibraryTenantId(req.user?.tenant_id),
      req.user?.sub ?? '',
    );
  }
  @Get('borrowings')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER)
  @ApiOperation({ summary: 'List borrowing records with optional filters' })
  @LibraryBorrowingPageResponse()
  @ApiQuery({
    name: 'borrowerType',
    required: false,
    enum: LibraryBorrowerType,
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: LibraryBorrowingStatus,
  })
  findBorrowings(
    @Req() req: Request,
    @Query('borrowerId') borrowerId?: string,
    @Query('bookId') bookId?: string,
    @Query(
      'borrowerType',
      new ParseEnumPipe(LibraryBorrowerType, { optional: true }),
    )
    borrowerType?: 'student' | 'staff',
    @Query(
      'status',
      new ParseEnumPipe(LibraryBorrowingStatus, { optional: true }),
    )
    status?: 'borrowed' | 'returned' | 'overdue',
    @Query() query: ListLegacyLibraryBorrowingsQueryDto = {},
  ) {
    return this.libraryService.findBorrowings(
      requireLibraryTenantId(req.user?.tenant_id),
      req.user?.sub ?? '',
      { ...query, borrowerId, bookId, borrowerType, status },
    );
  }
  @Post('loans')
  @LibraryRoute(LIB_CAP.loan, 'Commit a loan', R.LibraryLoanResponseDto)
  commitLoan(@Body() dto: CommitLibraryLoanDto, @Req() req: Request) {
    return this.libraryService.commitLoan(libraryActor(req), dto);
  }
  @Post('loans/:id/return')
  @LibraryRoute(LIB_CAP.ret, 'Record a return', R.LibraryLoanResponseDto)
  recordReturn(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordLibraryReturnDto,
    @Req() req: Request,
  ) {
    return this.libraryService.recordReturn(libraryActor(req), id, dto);
  }
  @Post('licences')
  @LibraryRoute(
    LIB_CAP.licence,
    'Register a licence',
    R.LibraryLicenceResponseDto,
  )
  registerLicence(@Body() dto: RegisterLibraryLicenceDto, @Req() req: Request) {
    return this.libraryService.registerLicence(libraryActor(req), dto);
  }
  @Patch('licences/:id')
  @LibraryRoute(
    LIB_CAP.licence,
    'Change a licence',
    R.LibraryLicenceResponseDto,
    { status: 'ok' },
  )
  changeLicence(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeLibraryLicenceDto,
    @Req() req: Request,
  ) {
    return this.libraryService.changeLicence(libraryActor(req), id, dto);
  }
}
