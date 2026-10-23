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
} from '@nestjs/swagger';
import { AssignmentsService } from './assignments.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { UpdateAssignmentDto } from './dto/update-assignment.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ASSIGNMENT_MANAGER_ROLES } from './assignment-route-roles';
import { requireAssignmentPrincipal } from './assignment-request-principal';

@ApiTags('Assignments')
@ApiBearerAuth('supabase-jwt')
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
    const { tenantId, userId } = requireAssignmentPrincipal(req);
    return this.assignmentsService.create(
      createAssignmentDto,
      tenantId,
      userId,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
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
    const { tenantId, userId } = requireAssignmentPrincipal(req);
    return this.assignmentsService.update(
      id,
      tenantId,
      updateAssignmentDto,
      userId,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Patch(':id/publish')
  @Roles(...ASSIGNMENT_MANAGER_ROLES)
  @ApiResponse({ status: 400, description: 'Bad request - invalid input' })
  @ApiOperation({ summary: 'Publish an assignment' })
  @ApiResponse({
    status: 200,
    description: 'Assignment published successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, userId } = requireAssignmentPrincipal(req);
    return this.assignmentsService.publish(
      id,
      tenantId,
      userId,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Patch(':id/close')
  @Roles(...ASSIGNMENT_MANAGER_ROLES)
  @ApiResponse({ status: 400, description: 'Bad request - invalid input' })
  @ApiOperation({ summary: 'Close an assignment' })
  @ApiResponse({ status: 200, description: 'Assignment closed successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  close(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, userId } = requireAssignmentPrincipal(req);
    return this.assignmentsService.close(
      id,
      tenantId,
      userId,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Delete(':id')
  @Roles(...ASSIGNMENT_MANAGER_ROLES)
  @ApiResponse({ status: 400, description: 'Bad request - invalid input' })
  @ApiOperation({ summary: 'Delete an assignment' })
  @ApiResponse({ status: 200, description: 'Assignment deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiResponse({
    status: 409,
    description: 'Conflict - student submissions reference the assignment',
  })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, userId } = requireAssignmentPrincipal(req);
    return this.assignmentsService.remove(
      id,
      tenantId,
      userId,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }
}
