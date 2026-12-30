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
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ListDocumentsQueryDto } from './dto/list-documents-query.dto';
import {
  DocumentAccessLogResponseDto,
  DocumentDownloadResponseDto,
  DocumentListResponseDto,
  DocumentResponseDto,
} from './dto/document-response.dto';
import { requireActorId } from '../common/require-actor-id';
import { ReleaseOperationDisabled } from '../common/decorators/release-operation-disabled.decorator';
import {
  DOCUMENT_READ_ROLES,
  DOCUMENT_WRITE_ROLES,
} from './documents-manager.roles';

/**
 * DocumentsManagerController — tenant- and school-scoped reads and metadata updates for the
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
  @Roles(...DOCUMENT_READ_ROLES)
  @ApiOperation({ summary: 'List documents visible to the caller' })
  @ApiOkResponse({ type: DocumentListResponseDto })
  list(@Query() query: ListDocumentsQueryDto, @Req() req: RoleScopedRequest) {
    return this.service.list(
      requireActorId(req.user?.sub),
      req.userRoles,
      query,
      req.organizationScope,
    );
  }

  @Get(':id')
  @Roles(...DOCUMENT_READ_ROLES)
  @ApiOperation({ summary: 'Fetch a single document by id' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: DocumentResponseDto })
  getById(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.getById(
      requireActorId(req.user?.sub),
      id,
      req.userRoles,
      req.organizationScope,
    );
  }

  @Get(':id/download')
  @ReleaseOperationDisabled('documents.download')
  @Roles(...DOCUMENT_READ_ROLES)
  @ApiOperation({ summary: 'Get a download URL for a document' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: DocumentDownloadResponseDto })
  download(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.downloadUrl(
      requireActorId(req.user?.sub),
      id,
      req.userRoles,
      req.organizationScope,
    );
  }

  @Get(':id/access-logs')
  @Roles(...DOCUMENT_READ_ROLES)
  @ApiOperation({ summary: 'List access-log entries for a document' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: DocumentAccessLogResponseDto, isArray: true })
  accessLogs(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.accessLogs(
      requireActorId(req.user?.sub),
      id,
      req.userRoles,
      req.organizationScope,
    );
  }

  @Patch(':id')
  @Roles(...DOCUMENT_WRITE_ROLES)
  @ApiOperation({ summary: 'Update document metadata' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: DocumentResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDocumentDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.update(
      requireActorId(req.user?.sub),
      id,
      dto,
      req.userRoles,
      req.organizationScope,
    );
  }
}
