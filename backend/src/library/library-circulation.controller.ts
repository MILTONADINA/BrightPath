import { requireActorId } from '../common/require-actor-id';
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
} from '@nestjs/common';
import { ApiOperation, ApiParam } from '@nestjs/swagger';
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
import { LIB_CAP } from './library-organization-scope.helper';
import {
  CustodyCirculationRoute,
  LegacyCirculationRoute,
} from './library-circulation-mode.guard';
import { libraryActor } from './library.helper';
import { requireTenantId } from '../common/require-tenant-id';
import {
  LibraryApi,
  LibraryOperation,
  LibraryRoute,
  LibraryReturnResponse,
} from './library-money.swagger';
@LibraryApi()
@Controller('library')
@UseGuards(SupabaseGuard, RolesGuard)
export class LibraryCirculationController {
  constructor(private readonly libraryService: LibraryService) {}
  @Post('borrow')
  @LegacyCirculationRoute()
  @LibraryOperation('Issue a book to a borrower', R.LibraryBorrowingResponseDto)
  borrowBook(@Body() data: BorrowBookDto, @Req() req: Request) {
    return this.libraryService.borrowBook({
      ...data,
      tenantId: requireTenantId(req.user?.tenant_id),
      issuedBy: requireActorId(req.user?.sub),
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
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }
  @Get('borrowings')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER)
  @ApiOperation({ summary: 'List borrowing records with optional filters' })
  @LibraryBorrowingPageResponse()
  findBorrowings(
    @Req() req: Request,
    @Query() query: ListLegacyLibraryBorrowingsQueryDto = {},
  ) {
    return this.libraryService.findBorrowings(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      query,
    );
  }
  @Post('loans')
  @CustodyCirculationRoute()
  @LibraryRoute(LIB_CAP.loan, 'Commit a loan', R.LibraryLoanResponseDto, {
    gone: true,
  })
  commitLoan(@Body() dto: CommitLibraryLoanDto, @Req() req: Request) {
    return this.libraryService.commitLoan(libraryActor(req), dto);
  }
  @Post('loans/:id/return')
  @CustodyCirculationRoute()
  @LibraryRoute(LIB_CAP.ret, 'Record a return', R.LibraryLoanResponseDto, {
    idParam: true,
  })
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
    { status: 'ok', idParam: true },
  )
  changeLicence(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeLibraryLicenceDto,
    @Req() req: Request,
  ) {
    return this.libraryService.changeLicence(libraryActor(req), id, dto);
  }
}
