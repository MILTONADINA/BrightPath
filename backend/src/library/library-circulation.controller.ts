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
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  BorrowBookDto,
  CreateReservationDto,
  WaiveFineDto,
} from './dto/library.dto';

/**
 * Library Circulation Controller
 * Handles borrowings, reservations, and fines.
 */
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@Controller('library')
@UseGuards(SupabaseGuard, RolesGuard)
export class LibraryCirculationController {
  constructor(private readonly libraryService: LibraryService) {}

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
    );
  }

  @Get('borrowings')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER)
  @ApiOperation({ summary: 'List borrowing records with optional filters' })
  @ApiQuery({ name: 'borrowerId', required: false })
  @ApiQuery({ name: 'bookId', required: false })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['borrowed', 'returned', 'overdue'],
  })
  findBorrowings(
    @Req() req: Request,
    @Query('borrowerId') borrowerId?: string,
    @Query('bookId') bookId?: string,
    @Query('status') status?: 'borrowed' | 'returned' | 'overdue',
  ) {
    return this.libraryService.findBorrowings(req.user?.tenant_id ?? '', {
      borrowerId,
      bookId,
      status,
    });
  }

  // ========== RESERVATIONS ==========
  @Post('reservations')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Create a book reservation' })
  @ApiResponse({ status: 201, description: 'Reservation created' })
  createReservation(@Body() data: CreateReservationDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.createReservation({
      bookId: data.bookId,
      studentId: data.studentId,
      tenantId,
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
    return this.libraryService.cancelReservation(id, req.user?.tenant_id ?? '');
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
      studentId,
    );
  }

  // ========== FINES ==========
  @Get('fines')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({ summary: 'List library fines with optional filters' })
  @ApiQuery({ name: 'studentId', required: false })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['pending', 'paid', 'waived'],
  })
  findFines(
    @Req() req: Request,
    @Query('studentId') studentId?: string,
    @Query('status') status?: 'pending' | 'paid' | 'waived',
  ) {
    return this.libraryService.findFines(req.user?.tenant_id ?? '', {
      studentId,
      status,
    });
  }

  @Post('fines/:id/pay')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({ summary: 'Mark a fine as paid' })
  @ApiParam({ name: 'id', format: 'uuid' })
  payFine(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.libraryService.payFine(id, req.user?.tenant_id ?? '');
  }

  @Post('fines/:id/waive')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({ summary: 'Waive a fine' })
  @ApiParam({ name: 'id', format: 'uuid' })
  waiveFine(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: WaiveFineDto,
    @Req() req: Request,
  ) {
    return this.libraryService.waiveFine(
      id,
      req.user?.tenant_id ?? '',
      data.reason,
    );
  }
}
