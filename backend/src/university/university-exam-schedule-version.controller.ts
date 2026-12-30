import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { EXAM_ADMIN_ROLES } from './university-exams.roles';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityExamScheduleVersionService } from './university-exam-schedule-version.service';
import { PublishScheduleVersionDto } from './dto/university-exam-schedule-version.dto';
import { RequiresExamCapability } from './university-exam-capability.guard';
import { UniversityExamScheduleVersionView } from './dto/university-exam-schedule-response.dto';

/** FR-012 atomic publication of an immutable schedule version. */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams/schedule-versions')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamScheduleVersionController {
  constructor(
    private readonly versions: UniversityExamScheduleVersionService,
  ) {}

  @Post()
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_SCHEDULE_PUBLISH')
  @ApiOperation({
    summary:
      'Publish drafted slots atomically as one immutable schedule version (FR-012)',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamScheduleVersionView,
    description: 'Version published with pending notifications',
  })
  @ApiResponse({
    status: 409,
    description: 'Conflict or stale reference; nothing published',
  })
  publish(
    @Body() dto: PublishScheduleVersionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.versions.publishVersion(
      universityAuthorizationContext(req),
      dto,
    );
  }
}
