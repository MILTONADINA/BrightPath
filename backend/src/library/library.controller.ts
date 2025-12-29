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
} from '@nestjs/common';
import { Request } from 'express';
import { LibraryService } from './library.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Prisma } from '@prisma/client';

@Controller('library')
@UseGuards(SupabaseGuard, RolesGuard)
export class LibraryController {
  constructor(private readonly libraryService: LibraryService) {}

  // ========== BOOKS ==========
  @Post('books')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  createBook(
    @Body() data: Prisma.library_booksUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.libraryService.createBook({ ...data, tenant_id: tenantId });
  }

  @Get('books')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER, UserRole.STUDENT)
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
  findBook(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.findBookById(id, tenantId);
  }

  @Patch('books/:id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  updateBook(
    @Param('id') id: string,
    @Body() data: Prisma.library_booksUncheckedUpdateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.updateBook(id, tenantId, data);
  }

  @Delete('books/:id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  deleteBook(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.deleteBook(id, tenantId);
  }

  // ========== BORROWINGS ==========
  @Post('borrow')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  borrowBook(
    @Body()
    data: {
      bookId: string;
      borrowerId: string;
      borrowerType: 'student' | 'staff';
      dueDate: string;
    },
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
  returnBook(@Param('borrowingId') borrowingId: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.returnBook(borrowingId, tenantId);
  }

  @Get('borrowings')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER)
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
  createReservation(
    @Body() data: { bookId: string; studentId: string },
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
  cancelReservation(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.cancelReservation(id, tenantId);
  }

  @Get('reservations')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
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
  payFine(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.payFine(id, tenantId);
  }

  @Post('fines/:id/waive')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  waiveFine(
    @Param('id') id: string,
    @Body() data: { reason: string },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.waiveFine(id, tenantId, data.reason);
  }

  // ========== STATS ==========
  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.PRINCIPAL)
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.libraryService.getLibraryStats(tenantId);
  }
}
