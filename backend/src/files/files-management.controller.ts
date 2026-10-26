import {
  Controller,
  Get,
  Delete,
  Param,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { FilesService } from './files.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ApiSyncReplayIdentity } from '../auth/sync-replay.decorator';
import { AppRole } from '../auth/app-roles';
import { FileResponseDto } from './dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Files')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('files')
@UseGuards(SupabaseGuard, RolesGuard)
export class FilesManagementController {
  constructor(private readonly filesService: FilesService) {}

  // ──────────────────────────────────────────────
  // GET /api/v1/files/:id
  // ──────────────────────────────────────────────

  @Get(':id')
  @ApiSyncReplayIdentity()
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
    UserRole.BURSAR,
    UserRole.LIBRARIAN,
    UserRole.NURSE,
    UserRole.COUNSELOR,
    UserRole.HOD,
    UserRole.LECTURER,
  )
  @ApiOperation({
    summary: 'Get file metadata by ID',
    description:
      'Returns metadata for a file record. The file must belong to the requesting tenant.',
  })
  @ApiParam({ name: 'id', description: 'File UUID', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'File metadata returned',
    type: FileResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid file id' })
  @ApiResponse({ status: 404, description: 'File not found' })
  async getFile(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() req: Request,
  ): Promise<FileResponseDto> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const userId = requireActorId(req.user?.sub);
    // PARENT/STUDENT callers must own the file (uploaded it, or it is attached
    // to their own / their child's student record) — tenant scoping alone is a
    // within-tenant IDOR. Only roles matched for this route may trigger the
    // service's staff short-circuit; excluded secondary roles are irrelevant.
    return this.filesService.getFile(id, tenantId, {
      userId,
      roles:
        (req as Request & { authorizedRoles?: AppRole[] }).authorizedRoles ??
        [],
    });
  }

  // ──────────────────────────────────────────────
  // DELETE /api/v1/files/:id
  // ──────────────────────────────────────────────

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({
    summary: 'Soft-delete a file',
    description:
      'Marks a file as deleted and hides it from every read path. The stored ' +
      'object is destroyed by the scheduled purge job 30 days later, so a file ' +
      'deleted by mistake is recoverable until then. After the purge the bytes ' +
      'and the metadata row are both gone permanently.',
  })
  @ApiParam({ name: 'id', description: 'File UUID', format: 'uuid' })
  @ApiResponse({ status: 204, description: 'File soft-deleted successfully' })
  @ApiResponse({ status: 400, description: 'Invalid file id' })
  @ApiResponse({ status: 404, description: 'File not found' })
  @ApiResponse({
    status: 409,
    description: 'FILE.ALREADY_ATTACHED — remove it from its record first',
  })
  async deleteFile(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() req: Request,
  ): Promise<void> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const userId = requireActorId(req.user?.sub);
    await this.filesService.deleteFile(id, tenantId, userId);
  }
}
