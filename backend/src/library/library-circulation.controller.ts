import {
  Controller,
  Get,
  Post,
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
} from '@nestjs/swagger';
import { Request } from 'express';
import { LibraryService } from './library.service';
import { LibraryCirculationService } from './library-circulation.service';
import { LIBRARY_ROUTE_GUARDS } from './library-route-guards';
import { RequireLibraryCapability } from './library-capability.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { BorrowBookDto, CreateReservationDto } from './dto/library.dto';
import {
  LibraryBorrowingListQueryDto,
  LibraryStudentListQueryDto,
} from './dto/library-list-query.dto';
import { actorIdOf, tenantIdOf } from './library-request-identity.helper';
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@Controller('library')
@UseGuards(...LIBRARY_ROUTE_GUARDS)
export class LibraryCirculationController {
  constructor(
    private readonly libraryService: LibraryService,
    private readonly circulationService: LibraryCirculationService,
  ) {}
  @Post('borrow')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.loan.commit')
  @ApiOperation({ summary: 'Issue a book to a borrower' })
  @ApiResponse({ status: 201, description: 'Book issued' })
  borrowBook(@Body() data: BorrowBookDto, @Req() req: Request) {
    return this.libraryService.borrowBook({
      ...data,
      dueDate: data.dueDate,
      tenantId: tenantIdOf(req),
      issuedBy: actorIdOf(req),
    });
  }
  @Get('borrowings')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER)
  @ApiOperation({ summary: 'List borrowing records with optional filters' })
  findBorrowings(
    @Req() req: Request,
    @Query() query: LibraryBorrowingListQueryDto,
  ) {
    return this.libraryService.findBorrowings(tenantIdOf(req), actorIdOf(req), {
      borrowerId: query.borrowerId,
      bookId: query.bookId,
      borrowerType: query.borrowerType,
      status: query.status,
    });
  }
  @Post('reservations')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER, UserRole.STUDENT)
  @RequireLibraryCapability('library.reserve')
  @ApiOperation({ summary: 'Create a book reservation' })
  @ApiResponse({ status: 201, description: 'Reservation created' })
  createReservation(@Body() data: CreateReservationDto, @Req() req: Request) {
    return this.circulationService.createReservation({
      bookId: data.bookId,
      studentId: data.studentId,
      tenantId: tenantIdOf(req),
      userId: actorIdOf(req),
    });
  }
  @Delete('reservations/:id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER, UserRole.STUDENT)
  @RequireLibraryCapability('library.reserve')
  @ApiOperation({ summary: 'Cancel a book reservation' })
  @ApiParam({ name: 'id', format: 'uuid' })
  cancelReservation(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    return this.circulationService.cancelReservation(
      id,
      tenantIdOf(req),
      actorIdOf(req),
    );
  }
  @Get('reservations')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({
    summary: 'List reservations, optionally filtered by student',
  })
  findReservations(
    @Req() req: Request,
    @Query() query: LibraryStudentListQueryDto,
  ) {
    return this.libraryService.findReservations(
      tenantIdOf(req),
      actorIdOf(req),
      query.studentId,
    );
  }
}
