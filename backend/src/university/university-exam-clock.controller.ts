import { Controller, Get, Req, UseGuards } from '@nestjs/common';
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
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityExamClockService } from './university-exam-clock.service';
import { ExamClockProvenanceDto } from './dto/university-exam-clock.dto';
import { EXAM_ADMIN_ROLES } from './university-exams.roles';

/** GET /university/exams/clock — the clock provenance a tertiary write stamps (FR-005). */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamClockController {
  constructor(private readonly clock: UniversityExamClockService) {}

  @Get('clock')
  @Roles(...EXAM_ADMIN_ROLES)
  @ApiOperation({ summary: 'Current tertiary exam clock provenance' })
  @ApiResponse({ status: 200, type: ExamClockProvenanceDto })
  currentClock(@Req() req: RoleScopedRequest) {
    return this.clock.currentClock(universityAuthorizationContext(req));
  }
}
