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
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiConsumes,
  ApiBearerAuth,
  ApiBody,
  ApiResponse,
} from '@nestjs/swagger';
import {
  AssignmentFileUploadsService,
  type UploadedFileLike,
} from './assignment-file-uploads.service';
import { UploadedFileDto } from './dto/uploaded-file.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { MULTER_UPLOAD_LIMITS } from '../common/multer-limits';
import { requireAssignmentUserId } from './assignment-request-principal';
import { RequireAssignmentIdempotencyKey } from './assignment-idempotency-key.guard';

/**
 * AssignmentFileUploadsController — multipart attachment uploads for
 * assignments and submissions, routed under /assignments to match the portal
 * contract. Tenant is resolved from the JWT, never the client.
 */
@ApiTags('Assignments')
@ApiBearerAuth('supabase-jwt')
@Controller('assignments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssignmentFileUploadsController {
  constructor(private readonly service: AssignmentFileUploadsService) {}

  @Post(':assignmentId/files')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.HOD, UserRole.PRINCIPAL)
  @RequireAssignmentIdempotencyKey()
  @UseInterceptors(FileInterceptor('file', MULTER_UPLOAD_LIMITS))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiResponse({
    status: 201,
    description: 'Attachment stored',
    type: UploadedFileDto,
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid input' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiResponse({ status: 413, description: 'Payload too large' })
  @ApiResponse({
    status: 500,
    description: 'Storage or database failure; the stored object is removed',
  })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  @ApiOperation({ summary: 'Upload an attachment for an assignment' })
  @ApiParam({ name: 'assignmentId', format: 'uuid' })
  uploadAssignmentFile(
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
    @UploadedFile() file: UploadedFileLike | undefined,
    @Req() req: AuthenticatedRequest,
  ): Promise<UploadedFileDto> {
    return this.service.uploadAssignmentFile(
      requireAssignmentUserId(req),
      assignmentId,
      file,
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
  @RequireAssignmentIdempotencyKey()
  @UseInterceptors(FileInterceptor('file', MULTER_UPLOAD_LIMITS))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiResponse({
    status: 201,
    description: 'Attachment stored',
    type: UploadedFileDto,
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid input' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiResponse({ status: 413, description: 'Payload too large' })
  @ApiResponse({
    status: 500,
    description: 'Storage or database failure; the stored object is removed',
  })
  @ApiResponse({ status: 404, description: 'Submission not found' })
  @ApiOperation({ summary: 'Upload an attachment for a submission' })
  @ApiParam({ name: 'submissionId', format: 'uuid' })
  uploadSubmissionFile(
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @UploadedFile() file: UploadedFileLike | undefined,
    @Req() req: AuthenticatedRequest,
  ): Promise<UploadedFileDto> {
    return this.service.uploadSubmissionFile(
      requireAssignmentUserId(req),
      submissionId,
      file,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }
}
