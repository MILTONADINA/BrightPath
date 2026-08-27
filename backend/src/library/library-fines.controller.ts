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
import { ApiTags, ApiParam, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { LibraryService } from './library.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { WaiveFineDto } from './dto/library.dto';
import { LibraryFineStatus } from './library-query.enums';
import {
  LibraryFineListResponse,
  LibraryFinePaidResponse,
  LibraryFineWaivedResponse,
} from './library-money.swagger';

/**
 * Library Fines Controller
 * Handles library fine listing, payment, and waiver.
 */
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@Controller('library')
@UseGuards(SupabaseGuard, RolesGuard)
export class LibraryFinesController {
  constructor(private readonly libraryService: LibraryService) {}

  // ========== FINES ==========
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
  ) {
    return this.libraryService.findFines(
      req.user?.tenant_id ?? '',
      req.user?.sub ?? '',
      { studentId, status },
    );
  }

  @Post('fines/:id/pay')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @LibraryFinePaidResponse()
  @ApiParam({ name: 'id', format: 'uuid' })
  payFine(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.libraryService.payFine(
      id,
      req.user?.tenant_id ?? '',
      req.user?.sub ?? '',
    );
  }

  @Post('fines/:id/waive')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @LibraryFineWaivedResponse()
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
      req.user?.sub ?? '',
    );
  }
}
