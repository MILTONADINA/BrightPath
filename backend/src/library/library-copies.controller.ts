import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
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
import { LibraryCopiesService } from './library-copies.service';
import { LIBRARY_ROUTE_GUARDS } from './library-route-guards';
import {
  RequireAnyLibraryCapability,
  RequireLibraryCapability,
} from './library-capability.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  RegisterLibraryCopyDto,
  RetireLibraryCopyDto,
} from './dto/library-copy.dto';
import { LibraryCopyListQueryDto } from './dto/library-cursor-list.dto';
import { LIBRARY_CAPABILITIES } from '../common/capabilities/library.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { LibraryCopyPageView } from './dto/library-write-response.dto';
import { LibraryReturnCopyDto } from './dto/library-money-response.dto';

/**
 * US-23.2 / BP-LIBRARY-COPY-REGISTER-001. Copy routes sit behind the library
 * release gate (FR-005) like every library route, so they answer 404 until a
 * release profile enables the row.
 */
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('library/copies')
@UseGuards(...LIBRARY_ROUTE_GUARDS)
@ApiExtension('x-library-capabilities', [...LIBRARY_CAPABILITIES])
export class LibraryCopiesController {
  constructor(
    private readonly copies: LibraryCopiesService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  // FR-006: the copies screen and the desk lookup (?copy_identifier=) read here.
  @RequireAnyLibraryCapability(
    'library.copy.write',
    'library.loan.commit',
    'library.return.record',
  )
  @ApiOperation({ summary: 'List physical copies (cursor page, max 100)' })
  @ApiResponse({
    status: 200,
    type: LibraryCopyPageView,
    description: 'A page of copies with its cursor',
  })
  listCopies(@Query() query: LibraryCopyListQueryDto, @Req() req: Request) {
    return this.copies.listCopies(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      query,
    );
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.copy.write')
  @ApiOperation({
    summary: 'Register one physical copy of a title in a school',
  })
  @ApiResponse({
    status: 201,
    type: LibraryReturnCopyDto,
    description: 'Copy registered',
  })
  @ApiResponse({
    status: 409,
    description: 'Copy identifier already registered',
  })
  async registerCopy(
    @Body() data: RegisterLibraryCopyDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    const organizationId =
      data.organization_id ??
      (await resolveActorCapabilityOrganizationId(
        this.prisma,
        tenantId,
        actorId,
        ['admin', 'librarian'],
      ));
    return this.copies.registerCopy(
      { ...data, organization_id: organizationId },
      tenantId,
      actorId,
    );
  }

  @Post(':id/retire')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.copy.write')
  @ApiOperation({
    summary: 'Retire a copy at the custody version the caller read',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 409,
    description: 'Open loan, stale version or already retired',
  })
  @ApiResponse({
    status: 201,
    type: LibraryReturnCopyDto,
    description: 'The retired library_copies row',
  })
  retireCopy(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: RetireLibraryCopyDto,
    @Req() req: Request,
  ) {
    return this.copies.retireCopy(
      id,
      data.expected_version,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      data.intent_id,
    );
  }
}
