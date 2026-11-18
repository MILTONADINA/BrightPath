import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBody,
  ApiBearerAuth,
  ApiCreatedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { LibraryService } from './library.service';
import { LIBRARY_ROUTE_GUARDS } from './library-route-guards';
import { RequireLibraryCapability } from './library-capability.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ReturnBookDto } from './dto/library-return.dto';
import { LibraryReturnResponse } from './library-money.swagger';
import { LibraryReturnResponseDto } from './dto/library-money-response.dto';
import type { LibraryReturnResult } from './library-return.helper';
import { actorIdOf, tenantIdOf } from './library-request-identity.helper';

/**
 * Physical return route (BP-LIBRARY-RETURN-001 / US-23.6). Kept in its own
 * controller so the circulation controller stays within its size cap.
 */
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@Controller('library')
@UseGuards(...LIBRARY_ROUTE_GUARDS)
export class LibraryReturnController {
  constructor(private readonly libraryService: LibraryService) {}

  @Post('return/:borrowingId')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.return.record')
  @ApiOperation({ operationId: 'LibraryCirculationController_returnBook' })
  @LibraryReturnResponse()
  @ApiParam({ name: 'borrowingId', format: 'uuid' })
  @ApiBody({ type: ReturnBookDto, required: false })
  @ApiCreatedResponse({ type: LibraryReturnResponseDto })
  returnBook(
    @Param('borrowingId', ParseUUIDPipe) borrowingId: string,
    @Req() req: Request,
    @Body() data?: ReturnBookDto,
  ): Promise<LibraryReturnResult> {
    return this.libraryService.returnBook(
      borrowingId,
      tenantIdOf(req),
      actorIdOf(req),
      data?.conditionDisputed,
    );
  }
}
