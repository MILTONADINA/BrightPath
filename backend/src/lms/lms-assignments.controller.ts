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
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
  UserRole.TEACHER,
] as const;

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
  @Roles(...WRITE_ROLES)
  @ApiOperation({ summary: 'Create an LMS assignment' })
  create(
    @Body() dto: CreateLmsAssignmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.create(req.user.sub, dto);
  }

  @Patch('assignments/:id')
  @Roles(...WRITE_ROLES)
  @ApiOperation({ summary: 'Update an LMS assignment' })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLmsAssignmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.update(req.user.sub, id, dto, req.userRoles);
  }

  @Get('assignments/:id/my-submission')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: "The caller's own submission for an assignment" })
  @ApiParam({ name: 'id', format: 'uuid' })
  mySubmission(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.mySubmission(req.user.sub, id);
  }
}
