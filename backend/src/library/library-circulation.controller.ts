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
import { CreateReservationDto } from './dto/library.dto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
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
  /**
   * FR-021 / FR-008: the prototype borrow decremented the retired
   * `available_copies` counter. It now refuses with a registered code before any
   * read or write; new loans commit through `POST /library/loans`.
   */
  @Post('borrow')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.loan.commit')
  @ApiOperation({
    summary: 'Retired: use POST /library/loans',
    deprecated: true,
  })
  @ApiResponse({
    status: 410,
    description: 'LIBRARY_LEGACY_ROUTE_RETIRED; nothing is written',
  })
  borrowBook(): never {
    throw new DomainException(
      ErrorCode.LIBRARY_LEGACY_ROUTE_RETIRED,
      'This route is retired; commit loans through POST /library/loans',
      { replacement: 'POST /library/loans' },
    );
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
