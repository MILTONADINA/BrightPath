import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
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
import {
  WorkLeaveDecisionDto,
  WorkLeaveVersionedIntentDto,
} from '../work-leave/dto/work-leave-leave.dto';
import { refusalWroteNothing } from '../work-leave/work-leave-no-effect.helper';
import { SchoolLeavePendingQueryDto } from './dto/school-leave-query.dto';
import {
  SchoolLeaveDecidedDto,
  SchoolLeaveMineDto,
  SchoolLeavePendingDto,
  SchoolLeaveRequestViewDto,
} from './dto/school-leave-response.dto';
import {
  SchoolLeaveAppealDto,
  SchoolLeaveRequestDto,
} from './dto/school-leave.dto';
import { SchoolLeaveDecisionService } from './school-leave-decision.service';
import { leaveActor } from './school-leave-live.helper';
import { SchoolLeaveRequestService } from './school-leave-request.service';
import { schoolLeaveReplay } from './school-leave.replay';

const REQUEST = 'employment.leave.request';
const DECIDE = 'employment.leave.decide';

/** J097: own leave and the decisions on it. Stored school grants only. */
@ApiTags('Staff Leave')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Capability not granted' })
@Controller('school-leave')
@UseGuards(SupabaseGuard, RolesGuard)
export class SchoolLeaveController {
  constructor(
    private readonly requests: SchoolLeaveRequestService,
    private readonly decisions: SchoolLeaveDecisionService,
  ) {}

  @Get('mine')
  @AdmitsSchoolGrant(REQUEST)
  @ApiOperation({ summary: 'My leave: balances and requests' })
  @ProjectedResponse(SchoolLeaveMineDto)
  mine(@Req() req: Request) {
    return this.requests.mine(leaveActor(req));
  }

  @Post('requests')
  @AdmitsSchoolGrant(REQUEST)
  @UseGuards(SchoolDutyFactorGuard)
  @ReplayedThrough(schoolLeaveReplay(REQUEST, 'leave.request'))
  @ApiOperation({ summary: 'Ask for leave' })
  @ProjectedResponse(SchoolLeaveRequestViewDto, { created: true })
  request(@Body() body: SchoolLeaveRequestDto, @Req() req: Request) {
    const actor = leaveActor(req);
    return refusalWroteNothing(() => this.requests.request(actor, body));
  }

  @Post('requests/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @AdmitsSchoolGrant(REQUEST)
  @UseGuards(SchoolDutyFactorGuard)
  @ReplayedThrough(schoolLeaveReplay(REQUEST, 'leave.cancel'))
  @ApiOperation({ summary: 'Cancel my leave request' })
  @ProjectedResponse(SchoolLeaveRequestViewDto)
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: WorkLeaveVersionedIntentDto,
    @Req() req: Request,
  ) {
    const actor = leaveActor(req);
    return refusalWroteNothing(() => this.requests.cancel(actor, id, body));
  }

  @Post('requests/:id/appeals')
  @AdmitsSchoolGrant(REQUEST)
  @UseGuards(SchoolDutyFactorGuard)
  @ReplayedThrough(schoolLeaveReplay(REQUEST, 'leave.appeal'))
  @ApiOperation({ summary: 'Appeal a decision on my leave request' })
  @ProjectedResponse(SchoolLeaveRequestViewDto, { created: true })
  appeal(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SchoolLeaveAppealDto,
    @Req() req: Request,
  ) {
    const actor = leaveActor(req);
    return refusalWroteNothing(() => this.requests.appeal(actor, id, body));
  }

  @Get('decisions/pending')
  @AdmitsSchoolGrant(DECIDE)
  @ApiOperation({ summary: 'Leave requests waiting for a decision' })
  @ProjectedResponse(SchoolLeavePendingDto)
  pending(@Query() query: SchoolLeavePendingQueryDto, @Req() req: Request) {
    return this.decisions.pending(leaveActor(req), query.cursor);
  }

  @Post('requests/:id/decisions')
  @AdmitsSchoolGrant(DECIDE)
  @UseGuards(SchoolDutyFactorGuard)
  @ReplayedThrough(schoolLeaveReplay(DECIDE, 'leave.decide'))
  @ApiOperation({ summary: 'Decide a leave request' })
  @ProjectedResponse(SchoolLeaveDecidedDto, { created: true })
  decide(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: WorkLeaveDecisionDto,
    @Req() req: Request,
  ) {
    const actor = leaveActor(req);
    return refusalWroteNothing(() => this.decisions.decide(actor, id, body));
  }
}
