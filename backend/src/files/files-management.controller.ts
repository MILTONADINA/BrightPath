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
  Header,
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
import { FilesReadService } from './usage/files-read.service';
import {
  FilesUseOperationGate,
  FilesUseProfileGuard,
} from './usage/files-use-profile.guard';
import { filesUseCaller } from './usage/files-usage.controller';
import { DurableProcessReadEnvelopeDto } from './usage/dto/files-use-read.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import {
  DurableProcessAdmissionGuard as Admission,
  DurableProcessOperation as Op,
} from '../common/durable-process/durable-process-admission.guard';

@ApiTags('Files')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('files')
@UseGuards(Admission, SupabaseGuard, RolesGuard)
export class FilesManagementController {
  constructor(
    private readonly filesService: FilesService,
    private readonly readService: FilesReadService,
  ) {}

  // ──────────────────────────────────────────────
  // GET /api/v1/files/:id  (legacy; migrated onto FR-010)
  // ──────────────────────────────────────────────

  /**
   * Feature 15 current-state delta (2): this legacy read is migrated onto the
   * FR-010 read contract — it is the `GET /files/:id/read?variant=original`
   * envelope, served by the same FilesReadService under the same current
   * relationship/purpose/scope checks. It no longer reads `file_records` or
   * mints a long-lived signed URL. While OWNER-FILE-001 holds it is denied by
   * the files-use profile gate before any domain read. The role list below is
   * only a pre-filter for RolesGuard; authority is `file.read` on the record.
   */
  @Get(':id')
  @Op('file.read')
  @UseGuards(FilesUseProfileGuard)
  @FilesUseOperationGate('read')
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
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary:
      'Read a file (legacy alias of GET /files/:id/read?variant=original)',
    description:
      'Returns the FR-010 read envelope {mode: CAPABILITY|PROXY, ...}. Kept so ' +
      'existing clients migrate onto one file API; new clients use /files/:id/read.',
    deprecated: true,
  })
  @ApiParam({ name: 'id', description: 'File object UUID', type: String })
  @ApiResponse({
    status: 200,
    description: 'Read envelope',
    type: DurableProcessReadEnvelopeDto,
  })
  @ApiResponse({
    status: 404,
    description: 'File not found or operation disabled',
  })
  async getFile(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() req: Request,
  ): Promise<DurableProcessReadEnvelopeDto> {
    return this.readService.envelope(
      id,
      { variant: 'original' },
      filesUseCaller(req),
    );
  }

  // ──────────────────────────────────────────────
  // DELETE /api/v1/files/:id
  // ──────────────────────────────────────────────

  @Delete(':id')
  @Op('file.legacy.delete')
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
  @ApiParam({ name: 'id', description: 'File UUID', type: String })
  @ApiResponse({ status: 204, description: 'File soft-deleted successfully' })
  @ApiResponse({ status: 404, description: 'File not found' })
  async deleteFile(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() req: Request,
  ): Promise<void> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const userId = requireActorId(req.user?.sub);
    await this.filesService.deleteFile(id, tenantId, userId);
  }
}
