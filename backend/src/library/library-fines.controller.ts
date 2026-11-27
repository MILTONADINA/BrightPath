import { Controller, Get, Query, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { LibraryService } from './library.service';
import { LIBRARY_ROUTE_GUARDS } from './library-route-guards';
import { Roles, UserRole } from '../auth/roles.decorator';
import { LibraryFineListQueryDto } from './dto/library-list-query.dto';
import { LibraryFineListResponse } from './library-money.swagger';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * Library Fines Controller: the read-only legacy fine list.
 *
 * FR-021 (BP-LIBRARY-FINE-APPEAL-001): the prototype `POST /library/fines/:id/pay`
 * and `POST /library/fines/:id/waive` routes are removed. A payment is recorded
 * only through the finance ledger, and a waiver is only an appeal decision by the
 * `library.fine.decide-appeal` capability (`POST /library/fine-appeals/:id/decision`).
 */
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('library')
@UseGuards(...LIBRARY_ROUTE_GUARDS)
export class LibraryFinesController {
  constructor(private readonly libraryService: LibraryService) {}

  @Get('fines')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @LibraryFineListResponse()
  findFines(@Req() req: Request, @Query() query: LibraryFineListQueryDto) {
    return this.libraryService.findFines(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      { studentId: query.studentId, status: query.status },
    );
  }
}
