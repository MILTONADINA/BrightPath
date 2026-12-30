import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExtension,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { LibraryLossesService } from './library-losses.service';
import { LIBRARY_ROUTE_GUARDS } from './library-route-guards';
import { RequireLibraryCapability } from './library-capability.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CorrectLossDto,
  RecordLossDto,
  ReviewLossDto,
} from './dto/library-loss.dto';
import { LIBRARY_CAPABILITIES } from '../common/capabilities/library.capabilities';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { LibraryLossFactView } from './dto/library-write-response.dto';

/**
 * US-23.7 / FR-018. The loss routes sit behind the library release gate (FR-005)
 * like every library route, so they answer 404 until a release profile enables
 * the row.
 */
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('library/losses')
@UseGuards(...LIBRARY_ROUTE_GUARDS)
@ApiExtension('x-library-capabilities', [...LIBRARY_CAPABILITIES])
export class LibraryLossesController {
  constructor(private readonly losses: LibraryLossesService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.loss.record')
  @ApiOperation({
    summary: 'Record a lost or damaged copy as a versioned custody fact',
  })
  @ApiResponse({
    status: 201,
    type: LibraryLossFactView,
    description: 'Loss recorded',
  })
  @ApiResponse({
    status: 409,
    description: 'Copy not available, custody changed, or intent reused',
  })
  record(@Body() data: RecordLossDto, @Req() req: Request) {
    return this.losses.record(
      data,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Post(':id/review')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.loss.review')
  @ApiOperation({
    summary: 'Review a recorded loss by a distinct reviewer',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: LibraryLossFactView,
    description: 'Review recorded',
  })
  @ApiResponse({
    status: 403,
    description: 'Reviewer is the recorder of this loss',
  })
  @ApiResponse({
    status: 409,
    description: 'Loss already reviewed, or intent reused',
  })
  review(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: ReviewLossDto,
    @Req() req: Request,
  ) {
    return this.losses.review(
      id,
      data,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Post(':id/corrections')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.loss.correct')
  @ApiOperation({
    summary: 'Correct a loss by appending a superseding version with a reason',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: LibraryLossFactView,
    description: 'Correction version appended',
  })
  @ApiResponse({
    status: 409,
    description: 'STALE_VERSION: the base version is no longer the latest',
  })
  correct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: CorrectLossDto,
    @Req() req: Request,
  ) {
    return this.losses.correct(
      id,
      data,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }
}
