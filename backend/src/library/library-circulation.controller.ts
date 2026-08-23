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
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { LibraryService } from './library.service';
import { LibraryCirculationService } from './library-circulation.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { BorrowBookDto, CreateReservationDto } from './dto/library.dto';

/** Handles library borrowings and reservations. */
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@Controller('library')
@UseGuards(SupabaseGuard, RolesGuard)
export class LibraryCirculationController {
  constructor(
    private readonly libraryService: LibraryService,
    // R46-01: reservation create/cancel route through the circulation service
    // directly so the caller's `sub` reaches the object-level authz check.
    private readonly circulationService: LibraryCirculationService,
  ) {}

  // ========== BORROWINGS ==========
  @Post('borrow')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({ summary: 'Issue a book to a borrower' })
  @ApiResponse({ status: 201, description: 'Book issued' })
  borrowBook(@Body() data: BorrowBookDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const issuedBy = req.user?.sub ?? '';
    return this.libraryService.borrowBook({
      ...data,
      dueDate: new Date(data.dueDate),
      tenantId,
      issuedBy,
    });
  }

  @Post('return/:borrowingId')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({ summary: 'Return a borrowed book' })
  @ApiParam({ name: 'borrowingId', format: 'uuid' })
  returnBook(
    @Param('borrowingId', ParseUUIDPipe) borrowingId: string,
    @Req() req: Request,
  ) {
    return this.libraryService.returnBook(
      borrowingId,
      req.user?.tenant_id ?? '',
      req.user?.sub ?? '',
    );
  }

  @Get('borrowings')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER)
  @ApiOperation({ summary: 'List borrowing records with optional filters' })
  @ApiQuery({ name: 'borrowerId', required: false })
  @ApiQuery({ name: 'bookId', required: false })
  @ApiQuery({
    name: 'borrowerType',
    required: false,
    enum: ['student', 'staff'],
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['borrowed', 'returned', 'overdue'],
  })
  findBorrowings(
    @Req() req: Request,
    @Query('borrowerId') borrowerId?: string,
    @Query('bookId') bookId?: string,
    @Query('borrowerType') borrowerType?: 'student' | 'staff',
    @Query('status') status?: 'borrowed' | 'returned' | 'overdue',
  ) {
    return this.libraryService.findBorrowings(
      req.user?.tenant_id ?? '',
      req.user?.sub ?? '',
      { borrowerId, bookId, borrowerType, status },
    );
  }

  // ========== RESERVATIONS ==========
  @Post('reservations')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Create a book reservation' })
  @ApiResponse({ status: 201, description: 'Reservation created' })
  createReservation(@Body() data: CreateReservationDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.circulationService.createReservation({
      bookId: data.bookId,
      studentId: data.studentId,
      tenantId,
      userId: req.user?.sub ?? '',
    });
  }

  @Delete('reservations/:id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Cancel a book reservation' })
  @ApiParam({ name: 'id', format: 'uuid' })
  cancelReservation(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    return this.circulationService.cancelReservation(
      id,
      req.user?.tenant_id ?? '',
      req.user?.sub ?? '',
    );
  }

  @Get('reservations')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({
    summary: 'List reservations, optionally filtered by student',
  })
  @ApiQuery({ name: 'studentId', required: false })
  findReservations(
    @Req() req: Request,
    @Query('studentId') studentId?: string,
  ) {
    return this.libraryService.findReservations(
      req.user?.tenant_id ?? '',
      req.user?.sub ?? '',
      studentId,
    );
  }
}
