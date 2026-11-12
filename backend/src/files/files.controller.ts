import {
  Controller,
  Post,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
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
import { refuseLegacyFileRoute } from './lifecycle/file-lifecycle-admission';
import { FILE_LIFECYCLE_OPERATIONS } from './lifecycle/file-lifecycle-policy';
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
export class FilesController {
  // ──────────────────────────────────────────────
  // POST /api/v1/files/upload-url
  // ──────────────────────────────────────────────

  @Post('upload-url')
  @Op('file.legacy.upload-url')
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
    summary: 'Legacy upload URL (migrated; refused)',
    description:
      'Superseded by POST /files/reservations. Answers RELEASE.OPERATION.DISABLED while files are disabled (OWNER-FILE-001), otherwise FILE.LIFECYCLE.REQUIRED. No URL is ever issued.',
  })
  @ApiResponse({
    status: 200,
    description:
      'Legacy success shape only; the migrated route refuses every call',
    type: UploadUrlResponseDto,
  })
  @ApiResponse({ status: 400, description: 'FILE.LIFECYCLE.REQUIRED' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'RELEASE.OPERATION.DISABLED' })
  requestUploadUrl(
    @Body() _dto: RequestUploadUrlDto,
    @Req() req: Request,
  ): UploadUrlResponseDto {
    requireTenantId(req.user?.tenant_id);
    requireActorId(req.user?.sub);
    // Migrated onto the durable reservation contract (feature 15 delta 2):
    // no presigned URL is minted here. Disabled per OWNER-FILE-001 / FR-018.
    return refuseLegacyFileRoute(FILE_LIFECYCLE_OPERATIONS.LEGACY_UPLOAD_URL);
  }

  // ──────────────────────────────────────────────
  // POST /api/v1/files/confirm
  // ──────────────────────────────────────────────

  @Post('confirm')
  @Op('file.legacy.confirm')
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
    summary: 'Legacy upload confirmation (migrated; refused)',
    description:
      'Superseded by POST /files/reservations/{ref}/confirm. Answers RELEASE.OPERATION.DISABLED while files are disabled (OWNER-FILE-001), otherwise FILE.LIFECYCLE.REQUIRED.',
  })
  @ApiResponse({
    status: 201,
    description:
      'Legacy success shape only; the migrated route refuses every call',
    type: FileResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Validation failed or FILE.LIFECYCLE.REQUIRED',
  })
  @ApiResponse({ status: 404, description: 'RELEASE.OPERATION.DISABLED' })
  confirmUpload(
    @Body() _dto: ConfirmUploadDto,
    @Req() req: Request,
  ): FileResponseDto {
    requireTenantId(req.user?.tenant_id);
    requireActorId(req.user?.sub);
    // A caller-supplied path can never be confirmed (BP-BLUEPRINT-0327-R01):
    // confirmation exists only as POST /files/reservations/{ref}/confirm.
    return refuseLegacyFileRoute(FILE_LIFECYCLE_OPERATIONS.LEGACY_CONFIRM);
  }
}
