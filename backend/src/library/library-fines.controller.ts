import { ListLegacyLibraryFinesQueryDto } from './dto/library-list-query.dto';
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
  ParseEnumPipe,
} from '@nestjs/common';
import { ApiTags, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { LibraryService } from './library.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  AssessLibraryFineDto,
  DecideLibraryFineAppealDto,
  FileLibraryFineAppealDto,
  RecordLibraryLossDto,
  ReviewLibraryLossDto,
} from './dto/library.dto';
import * as R from './dto/library-money-response.dto';
import { LibraryFineStatus } from './library-query.enums';
import { LibraryFineListResponse, LibraryRoute } from './library-money.swagger';
import {
  LIBRARY_BORROWER_ROLES,
  LIB_CAP,
} from './library-organization-scope.helper';
import { libraryActor } from './library.helper';

/**
 * Library fines, appeals and losses. Payment is recorded only in the finance
 * ledger and a waiver is an appeal decision by `library.fine.decide-appeal`
 * (FR-021): there is no pay or waive route here.
 */
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@Controller('library')
@UseGuards(SupabaseGuard, RolesGuard)
export class LibraryFinesController {
  constructor(private readonly libraryService: LibraryService) {}

  // Legacy fine list (read-only).
  @Get('fines')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @LibraryFineListResponse()
  @ApiQuery({ name: 'studentId', required: false })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: LibraryFineStatus,
  })
  findFines(
    @Req() req: Request,
    @Query('studentId') studentId?: string,
    @Query('status', new ParseEnumPipe(LibraryFineStatus, { optional: true }))
    status?: 'pending' | 'paid' | 'waived',
    @Query() query: ListLegacyLibraryFinesQueryDto = {},
  ) {
    return this.libraryService.findFines(
      req.user?.tenant_id ?? '',
      req.user?.sub ?? '',
      { ...query, studentId, status },
    );
  }

  // BPA-LIBRARY obligations, appeals and losses.
  @Post('fines')
  @LibraryRoute(
    LIB_CAP.assess,
    'Assess a fine',
    R.LibraryFineObligationResponseDto,
    { bucket: 'FINE' },
  )
  assessFine(@Body() dto: AssessLibraryFineDto, @Req() req: Request) {
    return this.libraryService.assessFine(libraryActor(req), dto);
  }
  // Standing is being the borrower of the fine, not a role: the role gate is
  // coarse and the service answers a uniform not-found to anyone else.
  @Post('fines/:id/appeal')
  @LibraryRoute(
    LIBRARY_BORROWER_ROLES,
    'File a fine appeal',
    R.LibraryFineAppealResponseDto,
    { bucket: 'FINE' },
  )
  fileAppeal(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: FileLibraryFineAppealDto,
    @Req() req: Request,
  ) {
    return this.libraryService.fileAppeal(libraryActor(req), id, dto);
  }
  @Post('fines/:id/appeal/decision')
  @LibraryRoute(
    LIB_CAP.decide,
    'Decide a fine appeal',
    R.LibraryFineAppealResponseDto,
    { bucket: 'FINE' },
  )
  decideAppeal(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecideLibraryFineAppealDto,
    @Req() req: Request,
  ) {
    return this.libraryService.decideAppeal(libraryActor(req), id, dto);
  }
  @Post('losses')
  @LibraryRoute(
    LIB_CAP.lossRecord,
    'Record a loss or damage',
    R.LibraryLossResponseDto,
  )
  recordLoss(@Body() dto: RecordLibraryLossDto, @Req() req: Request) {
    return this.libraryService.recordLoss(libraryActor(req), dto);
  }
  @Post('losses/:id/review')
  @LibraryRoute(
    LIB_CAP.lossReview,
    'Review a loss record',
    R.LibraryLossResponseDto,
  )
  reviewLoss(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewLibraryLossDto,
    @Req() req: Request,
  ) {
    return this.libraryService.reviewLoss(libraryActor(req), id, dto);
  }
}
