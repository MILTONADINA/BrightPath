import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { LIBRARY_ROUTE_GUARDS } from './library-route-guards';
import { RequireAnyLibraryCapability } from './library-capability.guard';
import { LibraryReadsService } from './library-reads.service';
import { LibraryCursorListQueryDto } from './dto/library-cursor-list.dto';
import {
  LibraryAllocationListQueryDto,
  LibraryDeskLoanListQueryDto,
  LibraryLossListQueryDto,
} from './dto/library-reads.dto';
import {
  LibraryAllocationPageDto,
  LibraryCustodyPageDto,
  LibraryDeskLoanPageDto,
  LibraryLossPageDto,
  LibraryLossRecordDto,
} from './dto/library-reads-response.dto';

/**
 * FR-006 read routes for the copies, loss and circulation-desk screens. Read
 * only, keyset-paginated (limit 1..100, default 25) and behind the library
 * release gate. OPEN QUESTION (FR-006): no read capability is defined, so each
 * read requires one of the capabilities of the write rows it serves.
 */
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'LIBRARY_CAPABILITY_REQUIRED' })
@ApiNotFoundResponse({ description: 'Not released, or not in your school' })
@Controller('library')
@UseGuards(...LIBRARY_ROUTE_GUARDS)
export class LibraryCustodyReadsController {
  constructor(private readonly reads: LibraryReadsService) {}

  @Get('copies/:id/custody')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireAnyLibraryCapability('library.copy.write')
  @ApiOperation({ summary: 'Custody transitions of one copy (cursor page)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: LibraryCustodyPageDto })
  copyCustody(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: LibraryCursorListQueryDto,
    @Req() req: Request,
  ) {
    return this.reads.copyCustody(id, query, ...identity(req));
  }

  @Get('losses')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireAnyLibraryCapability('library.loss.record', 'library.loss.review')
  @ApiOperation({ summary: 'Loss records with every version (cursor page)' })
  @ApiOkResponse({ type: LibraryLossPageDto })
  losses(@Query() query: LibraryLossListQueryDto, @Req() req: Request) {
    return this.reads.losses(query, ...identity(req));
  }

  @Get('losses/:id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireAnyLibraryCapability('library.loss.record', 'library.loss.review')
  @ApiOperation({ summary: 'One loss: record, review and correction versions' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: LibraryLossRecordDto })
  loss(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.reads.loss(id, ...identity(req));
  }

  @Get('reservations/allocations')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireAnyLibraryCapability('library.reserve')
  @ApiOperation({ summary: 'Copy and licence allocation reservations' })
  @ApiOkResponse({ type: LibraryAllocationPageDto })
  allocations(
    @Query() query: LibraryAllocationListQueryDto,
    @Req() req: Request,
  ) {
    return this.reads.allocations(query, ...identity(req));
  }

  @Get('loans')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireAnyLibraryCapability('library.loan.commit', 'library.return.record')
  @ApiOperation({ summary: 'Copy-bound loans for the desk (copy_id, open)' })
  @ApiOkResponse({ type: LibraryDeskLoanPageDto })
  deskLoans(@Query() query: LibraryDeskLoanListQueryDto, @Req() req: Request) {
    return this.reads.deskLoans(query, ...identity(req));
  }
}

/** Tenant and actor from the verified session, never from the query. */
export function identity(req: Request): [string, string] {
  return [requireTenantId(req.user?.tenant_id), requireActorId(req.user?.sub)];
}
