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
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { LmsAssignmentsService } from './lms-assignments.service';
import { CreateLmsAssignmentDto } from './dto/create-lms-assignment.dto';
import { UpdateLmsAssignmentDto } from './dto/update-lms-assignment.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { LMS_ASSIGNMENT_AUTHOR_ROLES } from './lms-access-roles';
import { requireActorId } from '../common/require-actor-id';
import { ApiUuidParams } from '../common/api-uuid-params.decorator';

/**
 * LmsAssignmentsController — create/update LMS assignments and the caller's
 * own submission lookup. Tenant + student always come from the JWT.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsAssignmentsController {
  constructor(private readonly service: LmsAssignmentsService) {}

  @Post('assignments')
  @Roles(...LMS_ASSIGNMENT_AUTHOR_ROLES)
  @ApiOperation({ summary: 'Create an LMS assignment' })
  create(@Body() dto: CreateLmsAssignmentDto, @Req() req: RoleScopedRequest) {
    return this.service.create(
      requireActorId(req.user?.sub),
      dto,
      req.authorizedRoleRows ?? [],
    );
  }

  @Patch('assignments/:id')
  @Roles(...LMS_ASSIGNMENT_AUTHOR_ROLES)
  @ApiOperation({ summary: 'Update an LMS assignment' })
  @ApiUuidParams(['id'], { status: 200, description: 'Assignment updated' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLmsAssignmentDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.update(
      requireActorId(req.user?.sub),
      id,
      dto,
      req.authorizedRoleRows ?? [],
    );
  }

  @Get('assignments/:id/my-submission')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: "The caller's own submission for an assignment" })
  @ApiUuidParams(['id'], { status: 200, description: 'Own submission' })
  mySubmission(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.mySubmission(requireActorId(req.user?.sub), id);
  }
}
