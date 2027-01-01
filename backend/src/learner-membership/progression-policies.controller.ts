import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SchoolDutyFactorGuard } from '../common/guards/school-duty-factor.guard';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  ProgressionPolicyApprovalDto,
  ProgressionPolicyDraftDto,
  ProgressionPolicyListQueryDto,
  ProgressionPolicyPageDto,
  ProgressionPolicyViewDto,
} from './dto/progression-policy.dto';
import { LearnerMembershipOperationGuard } from './learner-membership-operation.guard';
import {
  ApiLearnerMembershipController,
  LearnerMembershipRoute,
} from './learner-membership-route.helper';
import * as S from './progression-policies.controller.swagger';
import { policyActor } from './progression-policy-actor.helper';
import { policyVersionReplay } from './progression-policy-replay.helper';
import { ProgressionPolicyWriteGuard } from './progression-policy-write.guard';
import { ProgressionPolicyVersionsService } from './progression-policy-versions.service';

/**
 * J165: the school's progression policy versions. Tenant, school and person come
 * from the verified session. Every route answers RELEASE.OPERATION.DISABLED
 * until a release profile admits it; each POST needs an Idempotency-Key and a
 * body intent_id.
 */
@ApiLearnerMembershipController()
@Controller('progression/policy-versions')
@UseGuards(SupabaseGuard, LearnerMembershipOperationGuard)
export class ProgressionPoliciesController {
  constructor(private readonly versions: ProgressionPolicyVersionsService) {}

  @Post()
  @UseGuards(SchoolDutyFactorGuard, ProgressionPolicyWriteGuard)
  @ReplayedThrough(policyVersionReplay)
  @LearnerMembershipRoute('PROGRESSION_POLICY_DRAFT')
  @ApiOperation(S.DRAFT_OPERATION)
  @ApiCreatedResponse(S.DRAFT_CREATED)
  @ProjectResponseOnto(ProgressionPolicyViewDto)
  draft(@Body() dto: ProgressionPolicyDraftDto, @Req() req: Request) {
    return this.versions.draft(policyActor(req), {
      ...dto,
      effective_to: dto.effective_to ?? null,
    });
  }

  @Post(':id/approve')
  @UseGuards(SchoolDutyFactorGuard, ProgressionPolicyWriteGuard)
  @ReplayedThrough(policyVersionReplay)
  @LearnerMembershipRoute('PROGRESSION_POLICY_APPROVE')
  @ApiOperation(S.APPROVE_OPERATION)
  @ApiParam(S.APPROVE_PARAM)
  @ApiCreatedResponse(S.APPROVE_CREATED)
  @ProjectResponseOnto(ProgressionPolicyViewDto)
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ProgressionPolicyApprovalDto,
    @Req() req: Request,
  ) {
    return this.versions.approve(policyActor(req), { ...dto, draft_id: id });
  }

  @Get()
  @LearnerMembershipRoute('PROGRESSION_POLICY_LIST')
  @ApiOperation(S.LIST_OPERATION)
  @ApiOkResponse(S.LIST_OK)
  @ProjectResponseOnto(ProgressionPolicyPageDto)
  list(@Query() query: ProgressionPolicyListQueryDto, @Req() req: Request) {
    return this.versions.list(policyActor(req), query.limit, query.cursor);
  }

  @Get(':id')
  @LearnerMembershipRoute('PROGRESSION_POLICY_READ')
  @ApiOperation(S.READ_OPERATION)
  @ApiParam(S.READ_PARAM)
  @ApiOkResponse(S.READ_OK)
  @ProjectResponseOnto(ProgressionPolicyViewDto)
  read(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.versions.read(policyActor(req), id);
  }
}
