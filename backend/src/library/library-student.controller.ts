import { requireActorId } from '../common/require-actor-id';
import { LibraryPageResponse } from './library-page.swagger';
import { LibraryPageQueryDto } from './dto/library-list-query.dto';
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
import { ApiOperation, ApiParam } from '@nestjs/swagger';
import { Request } from 'express';
import { requireTenantId } from '../common/require-tenant-id';
import { LibraryService } from './library.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import {
  CancelReservationQueryDto,
  CreateReservationDto,
  ListLibraryReservationsQueryDto,
  ListLibraryTitlesQueryDto,
} from './dto/library.dto';
import {
  LibraryBorrowingListItemResponseDto,
  LibraryReservationPageResponseDto,
  LibraryReservationResponseDto,
  LibraryTitlePageResponseDto,
} from './dto/library-money-response.dto';
import { LIB_CAP } from './library-organization-scope.helper';
import { libraryActor } from './library.helper';
import { LibraryApi, LibraryRoute } from './library-money.swagger';

/**
 * Library borrower-facing controller
 *
 * Per-student borrowing reads for the native app / student portal "Borrowed
 * Books" tab. The general `GET /library/borrowings` list is staff-only
 * (ADMIN/LIBRARIAN/TEACHER), so a student could never load their own
 * transactions through it. This route adds the missing self-service read,
 * gated by ParentChildGuard: a STUDENT may only read their OWN borrowings
 * (students.id == :studentId && profile_id == sub), a PARENT only a linked
 * child's, and staff any in-tenant student — mirroring grades/student/:id.
 *
 * It also hosts the BPA-LIBRARY borrower operations: catalogue browsing with
 * derived availability, and reservations of a copy or a licence seat. A
 * borrower reserves only for themselves; a desk role may act for another
 * borrower of the same school.
 */
@LibraryApi()
@Controller('library')
@UseGuards(SupabaseGuard, RolesGuard)
export class LibraryStudentController {
  constructor(private readonly libraryService: LibraryService) {}

  @Get('borrowings/student/:studentId')
  @Roles(
    UserRole.ADMIN,
    UserRole.LIBRARIAN,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
  )
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'List borrowing records for a specific student' })
  @LibraryPageResponse(LibraryBorrowingListItemResponseDto)
  @ApiParam({ name: 'studentId', format: 'uuid' })
  findStudentBorrowings(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: RoleScopedRequest,
    @Query() query: LibraryPageQueryDto = {},
  ) {
    return this.libraryService.findStudentBorrowings(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      studentId,
      req.authorizedRoleRows ?? [],
      query,
    );
  }

  @Get('titles')
  @LibraryRoute(
    LIB_CAP.reserve,
    'Browse the catalogue',
    LibraryTitlePageResponseDto,
    { bucket: null, status: 'ok' },
  )
  listTitles(@Query() query: ListLibraryTitlesQueryDto, @Req() req: Request) {
    return this.libraryService.listTitles(libraryActor(req), query);
  }
  @Post('reservations')
  @LibraryRoute(
    LIB_CAP.reserve,
    'Reserve a copy or licence seat',
    LibraryReservationResponseDto,
    { gone: true },
  )
  reserve(@Body() dto: CreateReservationDto, @Req() req: Request) {
    return this.libraryService.reserve(libraryActor(req), dto);
  }
  @Delete('reservations/:id')
  @LibraryRoute(
    LIB_CAP.reserve,
    'Cancel a reservation',
    LibraryReservationResponseDto,
    { status: 'ok', idParam: true },
  )
  cancelReservation(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: CancelReservationQueryDto,
    @Req() req: Request,
  ) {
    return this.libraryService.cancelReservation(
      libraryActor(req),
      id,
      query.intent_id,
    );
  }
  @Get('reservations')
  @LibraryRoute(
    LIB_CAP.loan,
    'List reservations, optionally by student',
    LibraryReservationPageResponseDto,
    { bucket: null, status: 'ok' },
  )
  findReservations(
    @Query() query: ListLibraryReservationsQueryDto,
    @Req() req: Request,
  ) {
    return this.libraryService.findReservations(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      query,
    );
  }
}
