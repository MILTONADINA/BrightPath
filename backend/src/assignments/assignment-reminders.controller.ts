import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AssignmentRemindersService } from './assignment-reminders.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  CreateAssignmentRemindersDto,
  UpdateAssignmentReminderDto,
} from './dto/create-assignment-reminder.dto';
import { requireAssignmentUserId } from './assignment-request-principal';
import { RequireAssignmentIdempotencyKey } from './assignment-idempotency-key.guard';

/**
 * AssignmentRemindersController — list / create / update the reminder rules for
 * an assignment. Routed under /assignments to match the portal contract
 * (extended.ts). Tenant is resolved from the JWT, never from the request body;
 * the assignment / reminder id is asserted in-tenant in the service.
 */
@ApiTags('Assignments')
@ApiBearerAuth('supabase-jwt')
@Controller('assignments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssignmentRemindersController {
  constructor(private readonly remindersService: AssignmentRemindersService) {}

  @Get(':id/reminders')
  @Roles(UserRole.TEACHER, UserRole.HOD, UserRole.ADMIN)
  @ApiResponse({ status: 400, description: 'Bad request - invalid input' })
  @ApiOperation({ summary: 'List reminder rules for an assignment' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Reminder rules' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  listReminders(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.remindersService.listReminders(
      id,
      requireAssignmentUserId(req),
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Post(':id/reminders')
  @Roles(UserRole.TEACHER, UserRole.HOD, UserRole.ADMIN)
  @RequireAssignmentIdempotencyKey()
  @ApiResponse({ status: 400, description: 'Bad request - invalid input' })
  @ApiOperation({ summary: 'Create reminder rules for an assignment' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Reminder rules created' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({
    status: 409,
    description: 'Would exceed the 100 reminder rules per assignment cap',
  })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  createReminders(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CreateAssignmentRemindersDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.remindersService.createReminders(
      id,
      body.reminders,
      requireAssignmentUserId(req),
      req.authorizedRoles ?? req.userRoles,
    );
  }

  @Patch('reminders/:reminderId')
  @Roles(UserRole.TEACHER, UserRole.HOD, UserRole.ADMIN)
  @ApiResponse({ status: 400, description: 'Bad request - invalid input' })
  @ApiOperation({ summary: 'Update a reminder rule' })
  @ApiParam({ name: 'reminderId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Reminder rule updated' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Assignment reminder not found' })
  updateReminder(
    @Param('reminderId', ParseUUIDPipe) reminderId: string,
    @Body() body: UpdateAssignmentReminderDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.remindersService.updateReminder(
      reminderId,
      body,
      requireAssignmentUserId(req),
      req.authorizedRoles ?? req.userRoles,
    );
  }
}
