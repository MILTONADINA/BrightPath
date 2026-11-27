import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { LmsAssignmentsService } from './lms-assignments.service';
import { CreateLmsAssignmentDto } from './dto/create-lms-assignment.dto';
import { UpdateLmsAssignmentDto } from './dto/update-lms-assignment.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { LMS_ASSIGNMENT_AUTHOR_ROLES } from './lms-access-roles';

/**
 * LmsAssignmentsController — create/update LMS assignments and the caller's
 * own submission lookup. Tenant + student always come from the JWT.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard, LmsCapabilityGuard)
@RequireLmsCapability('assessment')
export class LmsAssignmentsController {
  constructor(private readonly service: LmsAssignmentsService) {}

  @Post('assignments')
  @Roles(...LMS_ASSIGNMENT_AUTHOR_ROLES)
  @ApiOperation({ summary: 'Create an LMS assignment' })
  create(@Body() dto: CreateLmsAssignmentDto, @Req() req: RoleScopedRequest) {
    return this.service.create(req.user.sub, dto, req.authorizedRoleRows ?? []);
  }

  @Patch('assignments/:id')
  @Roles(...LMS_ASSIGNMENT_AUTHOR_ROLES)
  @ApiOperation({ summary: 'Update an LMS assignment' })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLmsAssignmentDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.update(
      req.user.sub,
      id,
      dto,
      req.authorizedRoleRows ?? [],
    );
  }

  @Get('assignments/:id/my-submission')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: "The caller's own submission for an assignment" })
  @ApiParam({ name: 'id', format: 'uuid' })
  mySubmission(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.mySubmission(req.user.sub, id);
  }
}
