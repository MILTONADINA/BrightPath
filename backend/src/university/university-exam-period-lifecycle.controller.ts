import {
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Body,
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
import { UniversityExamPeriodLifecycleService } from './university-exam-period-lifecycle.service';
import { SupersedeExamPeriodDto } from './dto/university-exam-period-lifecycle.dto';
import { RequiresExamCapability } from './university-exam-capability.guard';
import { UniversityExamPeriodView } from './dto/university-exam-schedule-response.dto';

/**
 * FR-003 publication lifecycle for tertiary exam periods (publish, cancel,
 * supersede). Kept apart from UniversityExamsController to stay under the
 * controller size cap.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams/periods')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamPeriodLifecycleController {
  constructor(
    private readonly lifecycle: UniversityExamPeriodLifecycleService,
  ) {}

  @Post(':id/publish')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_PERIOD_ADMINISTER')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Publish a draft exam period (opens its window)' })
  @ApiResponse({
    status: 200,
    type: UniversityExamPeriodView,
    description: 'Exam period published',
  })
  @ApiResponse({
    status: 409,
    description: 'Not a draft, no window, or changed',
  })
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.lifecycle.publish(universityAuthorizationContext(req), id);
  }

  @Post(':id/cancel')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_PERIOD_ADMINISTER')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel an exam period' })
  @ApiResponse({
    status: 200,
    type: UniversityExamPeriodView,
    description: 'Exam period cancelled',
  })
  @ApiResponse({
    status: 409,
    description: 'Period can no longer be cancelled',
  })
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.lifecycle.cancel(universityAuthorizationContext(req), id);
  }

  @Post(':id/supersede')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_PERIOD_ADMINISTER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Supersede a published exam period with a new draft version',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamPeriodView,
    description: 'New draft version created',
  })
  @ApiResponse({ status: 409, description: 'Period is not published' })
  supersede(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SupersedeExamPeriodDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.lifecycle.supersede(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }
}
