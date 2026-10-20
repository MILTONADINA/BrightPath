import {
  Controller,
  Delete,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AssignmentFilesService } from './assignment-files.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requireAssignmentUserId } from './assignment-request-principal';

/**
 * AssignmentFilesController — delete attachments / reminders on assignments.
 * Routed under /assignments to match the portal contract. Tenant is resolved
 * from the JWT, never from the request.
 */
@ApiTags('Assignments')
@ApiBearerAuth('supabase-jwt')
@Controller('assignments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssignmentFilesController {
  constructor(private readonly filesService: AssignmentFilesService) {}

  @Delete('files/:fileId')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.HOD, UserRole.PRINCIPAL)
  @ApiResponse({ status: 400, description: 'Bad request - invalid input' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiOperation({ summary: 'Delete an assignment attachment' })
  @ApiParam({ name: 'fileId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Assignment file deleted' })
  @ApiResponse({ status: 404, description: 'Assignment file not found' })
  removeAssignmentFile(
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ id: string; deleted: true }> {
    return this.filesService.removeAssignmentFile(
      fileId,
      requireAssignmentUserId(req),
      req.authorizedRoles ?? req.userRoles,
    );
  }

  @Delete('submissions/files/:fileId')
  @HttpCode(HttpStatus.OK)
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
  )
  @ApiResponse({ status: 400, description: 'Bad request - invalid input' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiOperation({ summary: 'Delete a submission attachment' })
  @ApiParam({ name: 'fileId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Submission file deleted' })
  @ApiResponse({ status: 404, description: 'Submission file not found' })
  removeSubmissionFile(
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ id: string; deleted: true }> {
    return this.filesService.removeSubmissionFile(
      fileId,
      requireAssignmentUserId(req),
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Delete('reminders/:reminderId')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.HOD, UserRole.PRINCIPAL)
  @ApiResponse({ status: 400, description: 'Bad request - invalid input' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiOperation({ summary: 'Delete a configured assignment reminder' })
  @ApiParam({ name: 'reminderId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Assignment reminder deleted' })
  @ApiResponse({ status: 404, description: 'Assignment reminder not found' })
  removeReminder(
    @Param('reminderId', ParseUUIDPipe) reminderId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ id: string; deleted: true }> {
    return this.filesService.removeReminder(
      reminderId,
      requireAssignmentUserId(req),
      req.authorizedRoles ?? req.userRoles,
    );
  }
}
