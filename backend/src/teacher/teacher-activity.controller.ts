import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import {
  ActivityFeedItem,
  TeacherActivityService,
} from './teacher-activity.service';
import { TeacherActivityFeedQueryDto } from './dto/teacher-activity-feed-query.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherActivityController {
  constructor(
    private readonly teacherActivityService: TeacherActivityService,
  ) {}

  @Get('activity-feed')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: "Get the teacher's personal activity feed" })
  @ApiResponse({ status: 200, description: 'List of activity-feed items' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getActivityFeed(
    @Request() req: AuthenticatedRequest,
    @Query() query: TeacherActivityFeedQueryDto,
  ): Promise<ActivityFeedItem[]> {
    const tenantId = requireTenantId(req.tenantId);
    return this.teacherActivityService.getFeed(
      req.user.sub,
      tenantId,
      query.limit ?? 20,
      query.offset ?? 0,
    );
  }
}
