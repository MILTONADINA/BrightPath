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
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { AssignmentFilesService } from './assignment-files.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requireActorId } from '../common/require-actor-id';
import { ApiUuidParams } from '../common/api-uuid-params.decorator';

/**
 * AssignmentFilesController — delete attachments / reminders on assignments.
 * Routed under /assignments to match the portal contract. Tenant is resolved
 * from the JWT, never from the request.
 */
@ApiTags('Assignments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('assignments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssignmentFilesController {
  constructor(private readonly filesService: AssignmentFilesService) {}

  @Delete('files/:fileId')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.HOD, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete an assignment attachment' })
  @ApiParam({ name: 'fileId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Assignment file deleted' })
  @ApiResponse({ status: 400, description: 'Invalid file id' })
  @ApiResponse({ status: 404, description: 'Assignment file not found' })
  removeAssignmentFile(
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ id: string; deleted: true }> {
    return this.filesService.removeAssignmentFile(
      fileId,
      requireActorId(req.user?.sub),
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
  @ApiOperation({ summary: 'Delete a submission attachment' })
  @ApiParam({ name: 'fileId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Submission file deleted' })
  @ApiResponse({ status: 400, description: 'Invalid file id' })
  @ApiResponse({ status: 404, description: 'Submission file not found' })
  removeSubmissionFile(
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ id: string; deleted: true }> {
    return this.filesService.removeSubmissionFile(
      fileId,
      requireActorId(req.user?.sub),
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Delete('reminders/:reminderId')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.HOD, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete a configured assignment reminder' })
  @ApiResponse({ status: 200, description: 'Assignment reminder deleted' })
  @ApiResponse({ status: 404, description: 'Assignment reminder not found' })
  @ApiUuidParams(['reminderId'])
  removeReminder(
    @Param('reminderId', ParseUUIDPipe) reminderId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ id: string; deleted: true }> {
    return this.filesService.removeReminder(
      reminderId,
      requireActorId(req.user?.sub),
      req.authorizedRoles ?? req.userRoles,
    );
  }
}
