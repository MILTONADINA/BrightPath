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
import { LibraryFineAssessedResponseDto } from './dto/library-fine-obligation-response.dto';
import { LibraryFineAppealsService } from './library-fine-appeals.service';
import { LIBRARY_ROUTE_GUARDS } from './library-route-guards';
import { RequireLibraryCapability } from './library-capability.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { LIBRARY_CAPABILITIES } from '../common/capabilities/library.capabilities';
import {
  AssessFineDto,
  DecideFineAppealDto,
  FileFineAppealDto,
  PublishFinePolicyDto,
} from './dto/library-fine-appeal.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { ApiFineAppealDecisionCreated } from './library-fine-appeals-docs.helper';
import {
  LibraryFineAppealView,
  LibraryFinePolicyVersionView,
} from './dto/library-write-response.dto';

/**
 * US-23.8 / FR-014 / FR-015. Behind the library release gate (FR-005): every
 * route answers 404 until a release profile enables the row.
 */
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('library')
@UseGuards(...LIBRARY_ROUTE_GUARDS)
@ApiExtension('x-library-capabilities', [...LIBRARY_CAPABILITIES])
export class LibraryFineAppealsController {
  constructor(private readonly fineAppeals: LibraryFineAppealsService) {}

  @Post('fine-policies')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.fine.assess')
  @ApiOperation({ summary: 'Publish the next fine policy version of a school' })
  @ApiResponse({
    status: 201,
    type: LibraryFinePolicyVersionView,
    description: 'Policy version published',
  })
  @ApiResponse({
    status: 409,
    description: 'Concurrent publish or intent reused',
  })
  publishPolicy(@Body() data: PublishFinePolicyDto, @Req() req: Request) {
    return this.fineAppeals.publishPolicy(
      data,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Post('fines')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.fine.assess')
  @ApiOperation({
    summary: 'Assess a fine against a loan or loss under policy',
  })
  @ApiResponse({
    status: 201,
    description: 'Fine obligation created',
    type: LibraryFineAssessedResponseDto,
  })
  @ApiResponse({
    status: 422,
    description:
      'No policy, currency mismatch, no headroom or ineligible source',
  })
  assess(@Body() data: AssessFineDto, @Req() req: Request) {
    return this.fineAppeals.assess(
      data,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Post('fines/:id/appeals')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.fine.assess')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'File an appeal against a pending fine' })
  @ApiResponse({
    status: 201,
    type: LibraryFineAppealView,
    description: 'Appeal filed; fine is disputed',
  })
  @ApiResponse({
    status: 422,
    description: 'Window closed or no policy binding',
  })
  fileAppeal(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: FileFineAppealDto,
    @Req() req: Request,
  ) {
    return this.fineAppeals.fileAppeal(
      id,
      data,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Post('fine-appeals/:id/decision')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.fine.decide-appeal')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Decide an open appeal by a distinct reviewer' })
  @ApiFineAppealDecisionCreated()
  @ApiResponse({
    status: 403,
    description: 'Reviewer is the assessor or appellant',
  })
  @ApiResponse({ status: 409, description: 'Appeal is not open' })
  decideAppeal(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: DecideFineAppealDto,
    @Req() req: Request,
  ) {
    return this.fineAppeals.decideAppeal(
      id,
      data,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }
}
