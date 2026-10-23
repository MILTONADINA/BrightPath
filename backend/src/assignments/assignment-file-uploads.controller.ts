import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
  ApiResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { AssignmentFileUploadsService } from './assignment-file-uploads.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  AttachUploadedFileDto,
  AttachedEvidenceResponseDto,
} from '../files/dto';

const ATTACH_ERRORS = [
  { status: 400, description: 'Validation failed' },
  { status: 404, description: "Resource, or the caller's upload, not found" },
  {
    status: 409,
    description:
      'FILE.NOT_READY (retry after inspection) or FILE.ALREADY_ATTACHED',
  },
  { status: 422, description: 'FILE.REJECTED — the upload failed inspection' },
] as const;

/**
 * AssignmentFileUploadsController — INV-STORAGE-006 attach endpoints for
 * assignment and submission evidence, routed under /assignments to match the
 * portal contract. The body names the caller's confirmed upload by opaque id;
 * bytes travel only through the canonical reservation flow. Tenant comes from
 * the JWT, never the client.
 */
@ApiTags('Assignments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('assignments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssignmentFileUploadsController {
  constructor(private readonly service: AssignmentFileUploadsService) {}

  @Post(':assignmentId/files')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.HOD, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Attach an uploaded file to an assignment' })
  @ApiParam({ name: 'assignmentId', format: 'uuid' })
  @ApiResponse({ status: 201, type: AttachedEvidenceResponseDto })
  @ApiResponse(ATTACH_ERRORS[0])
  @ApiResponse(ATTACH_ERRORS[1])
  @ApiResponse(ATTACH_ERRORS[2])
  @ApiResponse(ATTACH_ERRORS[3])
  attachAssignmentFile(
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
    @Body() dto: AttachUploadedFileDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<AttachedEvidenceResponseDto> {
    return this.service.attachAssignmentFile(
      requireActorId(req.user?.sub),
      requireTenantId(req.user?.tenant_id),
      assignmentId,
      dto.fileId,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Post('submissions/:submissionId/files')
  @HttpCode(HttpStatus.CREATED)
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
  )
  @ApiOperation({ summary: 'Attach an uploaded file to a submission' })
  @ApiParam({ name: 'submissionId', format: 'uuid' })
  @ApiResponse({ status: 201, type: AttachedEvidenceResponseDto })
  @ApiResponse(ATTACH_ERRORS[0])
  @ApiResponse(ATTACH_ERRORS[1])
  @ApiResponse(ATTACH_ERRORS[2])
  @ApiResponse(ATTACH_ERRORS[3])
  attachSubmissionFile(
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @Body() dto: AttachUploadedFileDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<AttachedEvidenceResponseDto> {
    return this.service.attachSubmissionFile(
      requireActorId(req.user?.sub),
      requireTenantId(req.user?.tenant_id),
      submissionId,
      dto.fileId,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }
}
