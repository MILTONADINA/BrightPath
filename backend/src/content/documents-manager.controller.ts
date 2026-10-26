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
  ApiResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { DocumentsManagerService } from './documents-manager.service';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ListDocumentsQueryDto } from './dto/list-documents-query.dto';
import {
  DocumentAccessLogResponseDto,
  DocumentDownloadResponseDto,
  DocumentListResponseDto,
  DocumentResponseDto,
} from './dto/document-response.dto';
import { requireActorId } from '../common/require-actor-id';
import {
  DOCUMENT_READ_ROLES,
  DOCUMENT_WRITE_ROLES,
} from './documents-write.roles';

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
  @ApiResponse({ status: 400, description: 'Invalid document id or query' })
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
  @Roles(...DOCUMENT_READ_ROLES)
  @ApiOperation({ summary: 'Fetch a single document by id' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: DocumentResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid document id or query' })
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
  @Roles(...DOCUMENT_READ_ROLES)
  @ApiOperation({ summary: 'Get a download URL for a document' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: DocumentDownloadResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid document id or query' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  @ApiResponse({ status: 409, description: 'FILE.NOT_READY — retry shortly' })
  @ApiResponse({ status: 502, description: 'Storage could not sign the URL' })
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
  @Roles(...DOCUMENT_READ_ROLES)
  @ApiOperation({ summary: 'List access-log entries for a document' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: DocumentAccessLogResponseDto, isArray: true })
  @ApiResponse({ status: 400, description: 'Invalid document id or query' })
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
  @Roles(...DOCUMENT_WRITE_ROLES)
  @ApiOperation({ summary: 'Update document metadata' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: DocumentResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid document id or query' })
  @ApiResponse({
    status: 409,
    description: 'Document changed while updating; retry the request',
  })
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
