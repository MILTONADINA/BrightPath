import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Roles, UserRole } from '../auth/roles.decorator';
import { LIBRARY_ROUTE_GUARDS } from './library-route-guards';
import { RequireAnyLibraryCapability } from './library-capability.guard';
import { LibraryReadsService } from './library-reads.service';
import { LibraryCursorListQueryDto } from './dto/library-cursor-list.dto';
import { LibraryFineAppealListQueryDto } from './dto/library-reads.dto';
import {
  LibraryFineAppealPageDto,
  LibraryFineObligationPageDto,
} from './dto/library-reads-response.dto';
import { identity } from './library-custody-reads.controller';

/**
 * FR-006 Fines and appeals view: obligations (currency, policy version, exact
 * amount string, remaining headroom) and appeals with their window end. Each
 * row carries its own currency; the API never sums money.
 */
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'LIBRARY_CAPABILITY_REQUIRED' })
@ApiNotFoundResponse({ description: 'Not released' })
@Controller('library')
@UseGuards(...LIBRARY_ROUTE_GUARDS)
export class LibraryFineReadsController {
  constructor(private readonly reads: LibraryReadsService) {}

  @Get('fines/obligations')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireAnyLibraryCapability(
    'library.fine.assess',
    'library.fine.decide-appeal',
  )
  @ApiOperation({ summary: 'Fine obligations with remaining headroom' })
  @ApiOkResponse({ type: LibraryFineObligationPageDto })
  obligations(@Query() query: LibraryCursorListQueryDto, @Req() req: Request) {
    return this.reads.fineObligations(query, ...identity(req));
  }

  @Get('fine-appeals')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireAnyLibraryCapability(
    'library.fine.assess',
    'library.fine.decide-appeal',
  )
  @ApiOperation({ summary: 'Fine appeals with the appeal-window end' })
  @ApiOkResponse({ type: LibraryFineAppealPageDto })
  appeals(@Query() query: LibraryFineAppealListQueryDto, @Req() req: Request) {
    return this.reads.fineAppeals(query, ...identity(req));
  }
}
