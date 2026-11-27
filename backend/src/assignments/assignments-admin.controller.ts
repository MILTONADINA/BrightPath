import {
  Controller,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { AssignmentsService } from './assignments.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { UpdateAssignmentDto } from './dto/update-assignment.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ASSIGNMENT_MANAGER_ROLES } from './assignment-route-roles';
import { LMS_JOURNEY_OPERATION } from './journey/lms-assignment-journey.operations';
import {
  LmsJourneyAdmissionGuard,
  LmsJourneyOperationRoute,
} from './journey/lms-assignment-journey-admission.guard';
import * as routes from './assignments-admin-routes.helper';

@ApiTags('Assignments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('assignments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssignmentsAdminController {
  constructor(private readonly assignmentsService: AssignmentsService) {}

  @Post()
  @Roles(...ASSIGNMENT_MANAGER_ROLES)
  @ApiOperation({ summary: 'Create a new assignment' })
  @ApiResponse({ status: 201, description: 'Assignment created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  create(
    @Body() createAssignmentDto: CreateAssignmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return routes.create(this.assignmentsService, createAssignmentDto, req);
  }

  @Patch(':id')
  @Roles(...ASSIGNMENT_MANAGER_ROLES)
  @ApiOperation({ summary: 'Update an assignment' })
  @ApiResponse({ status: 200, description: 'Assignment updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateAssignmentDto: UpdateAssignmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return routes.update(this.assignmentsService, id, updateAssignmentDto, req);
  }

  @Patch(':id/publish')
  @Roles(...ASSIGNMENT_MANAGER_ROLES)
  @UseGuards(LmsJourneyAdmissionGuard)
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.PUBLISH)
  @ApiOperation({
    summary: 'Publish an assignment (retired flag flip)',
    deprecated: true,
    description:
      'Deprecated; use POST /assignments/:id/publications. Denied unless the release profile admits it.',
  })
  @ApiResponse({
    status: 200,
    description: 'Never returned: the unversioned flag flip is retired',
  })
  @ApiResponse({
    status: 403,
    description: 'LMS.ASSIGNMENT.LEGACY_PATH_DENIED',
  })
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return routes.publish(this.assignmentsService, id, req);
  }

  @Patch(':id/close')
  @Roles(...ASSIGNMENT_MANAGER_ROLES)
  @ApiOperation({ summary: 'Close an assignment' })
  @ApiResponse({ status: 200, description: 'Assignment closed successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  close(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return routes.close(this.assignmentsService, id, req);
  }

  @Delete(':id')
  @Roles(...ASSIGNMENT_MANAGER_ROLES)
  @ApiOperation({ summary: 'Delete an assignment' })
  @ApiResponse({ status: 200, description: 'Assignment deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return routes.remove(this.assignmentsService, id, req);
  }
}
