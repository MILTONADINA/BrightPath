import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AdmitsSchoolGrant } from '../../auth/role-grants/school-grant-door.helper';
import { RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { SchoolDutyFactorGuard } from '../../common/guards/school-duty-factor.guard';
import { ReplayedThrough } from '../../common/interceptors/idempotency.interceptor';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { refusalWroteNothing } from '../work-leave/work-leave-no-effect.helper';
import {
  SchoolLeaveDraftDto,
  SchoolLeavePublishDto,
} from './dto/school-leave.dto';
import { SchoolLeavePolicyViewDto } from './dto/school-leave-response.dto';
import { leaveActor } from './school-leave-live.helper';
import { SchoolLeavePolicyService } from './school-leave-policy.service';
import { schoolLeaveReplay } from './school-leave.replay';

/** J097: the school's leave policy. Stored school grants only, no role. */
@ApiTags('Staff Leave')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Capability not granted' })
@Controller('school-leave/policy')
@UseGuards(SupabaseGuard, RolesGuard)
export class SchoolLeavePolicyController {
  constructor(private readonly policy: SchoolLeavePolicyService) {}

  @Get()
  @AdmitsSchoolGrant(
    'employment.leave.policy.draft',
    'employment.leave.policy.publish',
  )
  @ApiOperation({ summary: "Read the school's leave policy and open draft" })
  @ProjectedResponse(SchoolLeavePolicyViewDto)
  read(@Req() req: Request) {
    return this.policy.read(leaveActor(req));
  }

  @Post('drafts')
  @AdmitsSchoolGrant('employment.leave.policy.draft')
  @UseGuards(SchoolDutyFactorGuard)
  @ReplayedThrough(
    schoolLeaveReplay('employment.leave.policy.draft', 'leave.policy.draft'),
  )
  @ApiOperation({ summary: 'Draft the leave policy for another to publish' })
  @ProjectedResponse(SchoolLeavePolicyViewDto, { created: true })
  draft(@Body() body: SchoolLeaveDraftDto, @Req() req: Request) {
    const actor = leaveActor(req);
    return refusalWroteNothing(() => this.policy.draft(actor, body));
  }

  @Post('versions')
  @AdmitsSchoolGrant('employment.leave.policy.publish')
  @UseGuards(SchoolDutyFactorGuard)
  @ReplayedThrough(
    schoolLeaveReplay(
      'employment.leave.policy.publish',
      'leave.policy.publish',
    ),
  )
  @ApiOperation({ summary: 'Publish the reviewed leave policy draft' })
  @ProjectedResponse(SchoolLeavePolicyViewDto, { created: true })
  publish(@Body() body: SchoolLeavePublishDto, @Req() req: Request) {
    const actor = leaveActor(req);
    return refusalWroteNothing(() => this.policy.publish(actor, body));
  }
}
