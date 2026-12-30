import {
  Body,
  Controller,
  Get,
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
import { UniversityExamSeatPlansService } from './university-exam-seat-plans.service';
import {
  ProposeExamSeatPlanDto,
  PublishExamSeatPlanDto,
} from './dto/university-exam-seat-plan.dto';
import { RequiresExamCapability } from './university-exam-capability.guard';
import {
  UniversityExamSeatPlanDetailView,
  UniversityExamSeatPlanProposalView,
  UniversityExamSeatPlanPublicationView,
  UniversityExamSeatPlanView,
} from './dto/university-exam-schedule-response.dto';

/** FR-015 seat and invigilator plans for a timetable slot. */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams/timetable')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamSeatPlansController {
  constructor(private readonly plans: UniversityExamSeatPlansService) {}

  @Post(':id/seat-plans')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_SEAT_PLAN_PUBLISH')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Propose a deterministic seat and invigilator plan (not yet authoritative)',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamSeatPlanProposalView,
    description: 'Plan proposed',
  })
  @ApiResponse({ status: 409, description: 'Capacity, pool or state conflict' })
  proposePlan(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ProposeExamSeatPlanDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.plans.proposePlan(universityAuthorizationContext(req), id, dto);
  }

  @Get(':id/seat-plans')
  @Roles(...EXAM_ADMIN_ROLES)
  @ApiOperation({ summary: 'List seat plan versions for a slot (max 100)' })
  @ApiResponse({
    status: 200,
    type: [UniversityExamSeatPlanView],
    description: 'Plans returned',
  })
  listPlans(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.plans.listPlans(universityAuthorizationContext(req), id);
  }

  @Get(':id/seat-plans/:planId')
  @Roles(...EXAM_ADMIN_ROLES)
  @ApiOperation({ summary: 'Read one seat plan with its items (max 100)' })
  @ApiResponse({
    status: 200,
    type: UniversityExamSeatPlanDetailView,
    description: 'Plan returned',
  })
  getPlan(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('planId', ParseUUIDPipe) planId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.plans.getPlan(universityAuthorizationContext(req), id, planId);
  }

  @Post(':id/seat-plans/:planId/publish')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_SEAT_PLAN_PUBLISH')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Publish a proposed plan atomically; supersedes the prior published plan',
  })
  @ApiResponse({
    status: 200,
    type: UniversityExamSeatPlanPublicationView,
    description: 'Plan published',
  })
  @ApiResponse({
    status: 409,
    description: 'Inputs changed or conflicting seats',
  })
  publishPlan(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('planId', ParseUUIDPipe) planId: string,
    @Body() dto: PublishExamSeatPlanDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.plans.publishPlan(
      universityAuthorizationContext(req),
      id,
      planId,
      dto,
    );
  }
}
