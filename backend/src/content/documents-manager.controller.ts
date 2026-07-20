import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { DocumentsManagerService } from './documents-manager.service';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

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
@Controller('documents')
@UseGuards(SupabaseGuard, RolesGuard)
export class DocumentsManagerController {
  constructor(private readonly service: DocumentsManagerService) {}

  @Get(':id')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Fetch a single document by id' })
  @ApiParam({ name: 'id', format: 'uuid' })
  getById(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.getById(req.user?.sub ?? '', id, req.userRoles);
  }

  @Get(':id/download')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Get a download URL for a document' })
  @ApiParam({ name: 'id', format: 'uuid' })
  download(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.downloadUrl(req.user?.sub ?? '', id, req.userRoles);
  }

  @Get(':id/access-logs')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'List access-log entries for a document' })
  @ApiParam({ name: 'id', format: 'uuid' })
  accessLogs(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.accessLogs(req.user?.sub ?? '', id, req.userRoles);
  }

  @Patch(':id')
  @Roles(...WRITE_ROLES)
  @ApiOperation({ summary: 'Update document metadata' })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDocumentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.update(req.user?.sub ?? '', id, dto, req.userRoles);
  }
}
