import { Controller, Post, Body, Req, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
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
import {
  RequestUploadUrlDto,
  UploadUrlResponseDto,
  ConfirmUploadDto,
  FileResponseDto,
} from './dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { quarantinedConfirmation } from './files-download.helper';
import { UploadAdmissionGuard } from '../common/guards/upload-admission.guard';
import { LegacyFilePath } from '../common/decorators/legacy-file-path.decorator';
import { DurableProcessAdmissionGuard as Admission, DurableProcessOperation as Op } from '../common/durable-process/durable-process-admission.guard';

@ApiTags('Files')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('files')
// FR-018: release admission runs before authentication on every route.
@UseGuards(Admission, SupabaseGuard, RolesGuard)
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Post('upload-url')
  @Op('file.legacy.upload-url')
  @UseGuards(UploadAdmissionGuard)
  // FR-003: superseded by POST /files/reservations; closed, never reopened.
  @LegacyFilePath()
  @ApiSyncReplayIdentity()
  @HttpCode(HttpStatus.OK)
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
    summary: 'Request a presigned upload URL',
    description:
      'Validates file constraints (size, MIME type) for the given category and returns a presigned URL the client should PUT the file to.',
  })
  @ApiResponse({
    status: 200,
    description: 'Presigned upload URL generated successfully',
    type: UploadUrlResponseDto,
  })
  @ApiResponse({ status: 400, description: 'File size or type not allowed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 500, description: 'Storage service error' })
  async requestUploadUrl(
    @Body() dto: RequestUploadUrlDto,
    @Req() req: Request,
  ): Promise<UploadUrlResponseDto> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const userId = requireActorId(req.user?.sub);
    return this.filesService.requestUploadUrl(
      dto,
      tenantId,
      userId,
      req.userRoles ?? [],
    );
  }

  @Post('confirm')
  @Op('file.legacy.confirm')
  @UseGuards(UploadAdmissionGuard)
  // FR-003: superseded by POST /files/reservations/:id/confirm.
  @LegacyFilePath()
  @ApiSyncReplayIdentity()
  @HttpCode(HttpStatus.CREATED)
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
    summary: 'Confirm a completed file upload',
    description:
      'FR-012: send the reservation intentId only; the server resolves the object path from the tenant- and school-scoped reservation. A differing legacy path is refused. The file lands in quarantine.',
  })
  @ApiResponse({
    status: 201,
    description: 'Upload confirmed into QUARANTINED state (never USABLE)',
    type: FileResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({
    status: 403,
    description:
      'Client path differs from the reservation, or a sensitive document binding needs an attachment authorization',
  })
  @ApiResponse({
    status: 404,
    description: 'Reservation or stored object not found for this caller',
  })
  async confirmUpload(
    @Body() dto: ConfirmUploadDto,
    @Req() req: Request,
  ): Promise<FileResponseDto> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const userId = requireActorId(req.user?.sub);
    // FR-008 (features 54/73): QUARANTINED, never USABLE, no read capability.
    const confirmed = await this.filesService.confirmUpload(
      dto,
      tenantId,
      userId,
      dto.fileName ?? 'unknown',
      dto.mimeType ?? 'application/octet-stream',
      dto.sizeBytes ?? 0,
    );
    return quarantinedConfirmation(confirmed);
  }
}
