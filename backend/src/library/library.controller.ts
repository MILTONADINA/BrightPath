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
import { Prisma } from '@prisma/client';
import { LibraryService } from './library.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateBookDto,
  UpdateBookDto,
  BorrowBookDto,
  CreateReservationDto,
  WaiveFineDto,
} from './dto/library.dto';

@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@Controller('library')
@UseGuards(SupabaseGuard, RolesGuard)
export class LibraryController {
  constructor(private readonly libraryService: LibraryService) {}

  // ========== BOOKS ==========
  @ApiOperation({ summary: 'Add book to library' })
  @ApiResponse({ status: 201, description: 'Add book to library' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post('books')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({ summary: 'Add a new book to the library' })
  @ApiResponse({ status: 201, description: 'Book created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createBook(
    @Body() data: CreateBookDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.libraryService.createBook({ ...data, tenant_id: tenantId } as unknown as Prisma.library_booksUncheckedCreateInput); // DTO→Prisma type bridge
  }

  @Get('books')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'List books with optional filters' })
  @ApiQuery({ name: 'category', required: false, description: 'Filter by book category' })
  @ApiQuery({ name: 'available', required: false, description: 'Filter by availability', enum: ['true', 'false'] })
  @ApiQuery({ name: 'search', required: false, description: 'Search by title, author, or ISBN' })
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
  @ApiResponse({ status: 200, description: 'Book details' })
  @ApiResponse({ status: 404, description: 'Book not found' })
  findBook(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.findBookById(id, tenantId);
  }

  @Patch('books/:id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({ summary: 'Update a book' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Book updated' })
  @ApiResponse({ status: 404, description: 'Book not found' })
  updateBook(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateBookDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.updateBook(id, tenantId, data as unknown as Prisma.library_booksUncheckedUpdateInput); // DTO→Prisma type bridge
  }

  @Delete('books/:id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({ summary: 'Delete a book from the library' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Book deleted' })
  @ApiResponse({ status: 404, description: 'Book not found' })
  deleteBook(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.deleteBook(id, tenantId);
  }

  // ========== BORROWINGS ==========
  @Post('borrow')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({ summary: 'Issue a book to a borrower' })
  @ApiResponse({ status: 201, description: 'Book issued' })
  @ApiResponse({ status: 400, description: 'No copies available or already borrowed' })
  borrowBook(
    @Body() data: BorrowBookDto,
    @Req() req: Request,
  ) {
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
  @ApiResponse({ status: 200, description: 'Book returned, includes fine amount if overdue' })
  @ApiResponse({ status: 404, description: 'Borrowing record not found' })
  @ApiResponse({ status: 400, description: 'Book already returned' })
  returnBook(@Param('borrowingId', ParseUUIDPipe) borrowingId: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.returnBook(borrowingId, tenantId);
  }

  @Get('borrowings')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER)
  @ApiOperation({ summary: 'List borrowing records with optional filters' })
  @ApiQuery({ name: 'borrowerId', required: false, description: 'Filter by borrower ID' })
  @ApiQuery({ name: 'bookId', required: false, description: 'Filter by book ID' })
  @ApiQuery({ name: 'status', required: false, description: 'Filter by status', enum: ['borrowed', 'returned', 'overdue'] })
  @ApiResponse({ status: 200, description: 'List of borrowing records' })
  findBorrowings(
    @Req() req: Request,
    @Query('borrowerId') borrowerId?: string,
    @Query('bookId') bookId?: string,
    @Query('status') status?: 'borrowed' | 'returned' | 'overdue',
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.findBorrowings(tenantId, {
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
  @ApiResponse({ status: 400, description: 'Already reserved' })
  @ApiResponse({ status: 404, description: 'Book not found' })
  createReservation(
    @Body() data: CreateReservationDto,
    @Req() req: Request,
  ) {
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
  @ApiResponse({ status: 200, description: 'Reservation cancelled' })
  @ApiResponse({ status: 404, description: 'Reservation not found' })
  cancelReservation(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.cancelReservation(id, tenantId);
  }

  @Get('reservations')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({ summary: 'List reservations, optionally filtered by student' })
  @ApiQuery({ name: 'studentId', required: false, description: 'Filter by student ID' })
  @ApiResponse({ status: 200, description: 'List of reservations' })
  findReservations(
    @Req() req: Request,
    @Query('studentId') studentId?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.findReservations(tenantId, studentId);
  }

  // ========== FINES ==========
  @Get('fines')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({ summary: 'List library fines with optional filters' })
  @ApiQuery({ name: 'studentId', required: false, description: 'Filter by student ID' })
  @ApiQuery({ name: 'status', required: false, description: 'Filter by fine status', enum: ['pending', 'paid', 'waived'] })
  @ApiResponse({ status: 200, description: 'List of fines' })
  findFines(
    @Req() req: Request,
    @Query('studentId') studentId?: string,
    @Query('status') status?: 'pending' | 'paid' | 'waived',
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.findFines(tenantId, { studentId, status });
  }

  @Post('fines/:id/pay')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({ summary: 'Mark a fine as paid' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Fine marked as paid' })
  @ApiResponse({ status: 404, description: 'Fine not found' })
  @ApiResponse({ status: 400, description: 'Fine is not pending' })
  payFine(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.payFine(id, tenantId);
  }

  @Post('fines/:id/waive')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @ApiOperation({ summary: 'Waive a fine' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Fine waived' })
  @ApiResponse({ status: 404, description: 'Fine not found' })
  waiveFine(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: WaiveFineDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.waiveFine(id, tenantId, data.reason);
  }

  // ========== STATS ==========
  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get library statistics' })
  @ApiResponse({ status: 200, description: 'Library statistics' })
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.getLibraryStats(tenantId);
  }
}
