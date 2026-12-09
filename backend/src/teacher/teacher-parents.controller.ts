import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { TeacherParentsPageQueryDto } from './dto/teacher-parents-page-query.dto';
import { TeacherService } from './teacher.service';
import { teacherCallerFromRequest } from './teacher-caller';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * Round 1b AE-03 / INV-TRUTH-022: the guardian list of the teacher's classes,
 * one bounded page at a time (max 100, ordered by guardian id). Split out of
 * TeacherAnalyticsController, which sits at its line cap; the route is
 * unchanged and the answer is still an array of the same row shape.
 */
@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherParentsController {
  constructor(private readonly teacherService: TeacherService) {}

  @Get('parents')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  // The operation id is kept from the former TeacherAnalyticsController
  // handler so generated clients keep their operation name.
  @ApiOperation({
    operationId: 'TeacherAnalyticsController_getAllParents',
    summary: 'List parents across teacher classes, one page',
  })
  @ApiResponse({ status: 200, description: 'One page of parents, by id' })
  async getAllParents(
    @Request() req: RoleScopedRequest,
    @Query() page: TeacherParentsPageQueryDto,
  ) {
    return this.teacherService.getAllParents(
      requireActorId(req.user?.sub),
      requireTenantId(req.tenantId),
      teacherCallerFromRequest(req),
      page,
    );
  }
}
