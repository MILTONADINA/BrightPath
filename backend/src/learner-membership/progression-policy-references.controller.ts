import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SchoolDutyFactorGuard } from '../common/guards/school-duty-factor.guard';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  ProgressionPolicyReferenceAddDto,
  ProgressionPolicyReferencePageDto,
  ProgressionPolicyReferenceQueryDto,
  ProgressionPolicyReferenceViewDto,
} from './dto/progression-policy-reference.dto';
import { LearnerMembershipOperationGuard } from './learner-membership-operation.guard';
import {
  ApiLearnerMembershipController,
  LearnerMembershipRoute,
} from './learner-membership-route.helper';
import { policyActor } from './progression-policy-actor.helper';
import { ProgressionPolicyReferencesService } from './progression-policy-references.service';
import { policyReferenceReplay } from './progression-policy-replay.helper';
import { ProgressionPolicyWriteGuard } from './progression-policy-write.guard';

/**
 * J165, feature 22 FR-012 (f): the acting school's own rule, evidence, notice and
 * appeal references. Whoever may draft a policy adds and lists them; none is
 * edited or removed. Refused with RELEASE.OPERATION.DISABLED until admitted.
 */
@ApiLearnerMembershipController()
@Controller('progression/policy-references')
@UseGuards(SupabaseGuard, LearnerMembershipOperationGuard)
export class ProgressionPolicyReferencesController {
  constructor(
    private readonly references: ProgressionPolicyReferencesService,
  ) {}

  @Post()
  @UseGuards(SchoolDutyFactorGuard, ProgressionPolicyWriteGuard)
  @ReplayedThrough(policyReferenceReplay)
  @LearnerMembershipRoute('PROGRESSION_POLICY_REFERENCE_ADD')
  @ApiOperation({
    summary: 'Add one reference a progression policy of the school may cite',
    description:
      'Needs a person the school named for progression.policy, or the school-issued progression.policy.approve operation grant. A reference is never edited: add another to replace it.',
  })
  @ApiCreatedResponse({
    description: 'The stored reference',
    type: ProgressionPolicyReferenceViewDto,
  })
  @ProjectResponseOnto(ProgressionPolicyReferenceViewDto)
  add(@Body() dto: ProgressionPolicyReferenceAddDto, @Req() req: Request) {
    return this.references.add(policyActor(req), { ...dto });
  }

  @Get()
  @LearnerMembershipRoute('PROGRESSION_POLICY_REFERENCE_LIST')
  @ApiOperation({
    summary: 'List the progression policy references of the school',
    description:
      'Newest first, at most 100 a page, optionally of one kind. Needs the same person as drafting.',
  })
  @ApiOkResponse({
    description: 'One page of references',
    type: ProgressionPolicyReferencePageDto,
  })
  @ProjectResponseOnto(ProgressionPolicyReferencePageDto)
  list(
    @Query() query: ProgressionPolicyReferenceQueryDto,
    @Req() req: Request,
  ) {
    const { kind, limit, cursor } = query;
    return this.references.list(policyActor(req), {
      kind,
      limit,
      before: cursor,
    });
  }
}
