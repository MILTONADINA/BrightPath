import {
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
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
import { UniversityExamScheduleService } from './university-exam-schedule.service';
import { RequiresExamCapability } from './university-exam-capability.guard';
import { UniversityExamTimetableSlotView } from './dto/university-exam-schedule-response.dto';

/** FR-007 publication of a drafted tertiary timetable slot. */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams/timetable')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamScheduleController {
  constructor(private readonly schedule: UniversityExamScheduleService) {}

  @Post(':id/publish')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_SCHEDULE_PUBLISH')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Publish a drafted slot after revalidating its schedule and references',
  })
  @ApiResponse({
    status: 200,
    type: UniversityExamTimetableSlotView,
    description: 'Slot published (or already published)',
  })
  @ApiResponse({
    status: 409,
    description: 'A reference is stale; nothing published',
  })
  publishSlot(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.schedule.publishSlot(universityAuthorizationContext(req), id);
  }
}
