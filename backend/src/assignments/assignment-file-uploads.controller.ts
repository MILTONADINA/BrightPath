import {
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
// FR-007 (feature 64): direct multipart upload is denied before the body is read.
import { LmsAssignmentLegacyPathDeniedGuard } from './journey/lms-assignment-journey-admission.guard';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiConsumes,
  ApiBearerAuth,
  ApiBody,
  ApiResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import {
  AssignmentFileUploadsService,
  type UploadedFileDto,
  type UploadedFileLike,
} from './assignment-file-uploads.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { MULTER_UPLOAD_LIMITS } from '../common/multer-limits';
import { UploadAdmissionGuard } from '../common/guards/upload-admission.guard';
import { requireActorId } from '../common/require-actor-id';
import { LegacyFilePath } from '../common/decorators/legacy-file-path.decorator';

/**
 * AssignmentFileUploadsController — multipart attachment uploads for
 * assignments and submissions, routed under /assignments to match the portal
 * contract. Tenant is resolved from the JWT, never the client.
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
  @UseGuards(UploadAdmissionGuard)
  @LegacyFilePath()
  @UseGuards(LmsAssignmentLegacyPathDeniedGuard)
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.HOD, UserRole.PRINCIPAL)
  @UseInterceptors(FileInterceptor('file', MULTER_UPLOAD_LIMITS))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: 'Upload an attachment for an assignment' })
  @ApiResponse({
    status: 415,
    description:
      'SECURITY.CONTENT_TYPE.UNSUPPORTED: executable, empty or unrecognised content; nothing stored',
  })
  @ApiParam({ name: 'assignmentId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Created' })
  uploadAssignmentFile(
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
    @UploadedFile() file: UploadedFileLike | undefined,
    @Req() req: AuthenticatedRequest,
  ): Promise<UploadedFileDto> {
    return this.service.uploadAssignmentFile(
      requireActorId(req.user?.sub),
      assignmentId,
      file,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Post('submissions/:submissionId/files')
  @UseGuards(UploadAdmissionGuard)
  @LegacyFilePath()
  @UseGuards(LmsAssignmentLegacyPathDeniedGuard)
  @HttpCode(HttpStatus.CREATED)
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
  )
  @UseInterceptors(FileInterceptor('file', MULTER_UPLOAD_LIMITS))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: 'Upload an attachment for a submission' })
  @ApiResponse({
    status: 415,
    description:
      'SECURITY.CONTENT_TYPE.UNSUPPORTED: executable, empty or unrecognised content; nothing stored',
  })
  @ApiParam({ name: 'submissionId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Created' })
  uploadSubmissionFile(
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @UploadedFile() file: UploadedFileLike | undefined,
    @Req() req: AuthenticatedRequest,
  ): Promise<UploadedFileDto> {
    return this.service.uploadSubmissionFile(
      requireActorId(req.user?.sub),
      submissionId,
      file,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }
}
