import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
  ApiOkResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { DocumentsManagerService } from './documents-manager.service';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ReleaseOperationDisabledGuard } from '../common/guards/release-operation-disabled.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ListDocumentsQueryDto } from './dto/list-documents-query.dto';
import {
  DocumentAccessLogResponseDto,
  DocumentDownloadResponseDto,
  DocumentListResponseDto,
  DocumentResponseDto,
} from './dto/document-response.dto';
import { requireActorId } from '../common/require-actor-id';

const READ_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.HOD,
  UserRole.REGISTRAR,
  UserRole.TEACHER,
  UserRole.BURSAR,
  UserRole.LIBRARIAN,
] as const;

const WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.HOD,
  UserRole.REGISTRAR,
] as const;

/**
 * DocumentsManagerController — tenant-scoped reads and metadata updates for the
 * Document-Manager feature. Tenant is resolved from the JWT, never the client.
 */
@ApiTags('Documents')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('documents')
@UseGuards(SupabaseGuard, RolesGuard)
export class DocumentsManagerController {
  constructor(private readonly service: DocumentsManagerService) {}

  @Get()
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'List documents visible to the caller' })
  @ApiOkResponse({ type: DocumentListResponseDto })
  list(
    @Query() query: ListDocumentsQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.list(
      requireActorId(req.user?.sub),
      req.userRoles,
      query,
    );
  }

  @Get(':id')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Fetch a single document by id' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: DocumentResponseDto })
  getById(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.getById(
      requireActorId(req.user?.sub),
      id,
      req.userRoles,
    );
  }

  @Get(':id/download')
  @UseGuards(ReleaseOperationDisabledGuard)
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Get a download URL for a document' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: DocumentDownloadResponseDto })
  download(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.downloadUrl(
      requireActorId(req.user?.sub),
      id,
      req.userRoles,
    );
  }

  @Get(':id/access-logs')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'List access-log entries for a document' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: DocumentAccessLogResponseDto, isArray: true })
  accessLogs(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.accessLogs(
      requireActorId(req.user?.sub),
      id,
      req.userRoles,
    );
  }

  @Patch(':id')
  @Roles(...WRITE_ROLES)
  @ApiOperation({ summary: 'Update document metadata' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: DocumentResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDocumentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.update(
      requireActorId(req.user?.sub),
      id,
      dto,
      req.userRoles,
    );
  }
}
