import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
} from '../../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ProjectedResponse } from '../../common/validation/response-projection';
import {
  LearnerBatchListDto,
  LearnerBatchListQueryDto,
} from './dto/learner-batch-list.dto';
import { learnerBatchActorOf } from './learner-batch-actor.helper';
import { LearnerBatchListService } from './learner-batch-list.service';
import { LEARNER_BATCH_CAPABILITY } from './learner-batch-scope.helper';

/** Feature 96 FR-019: the same requirement and holder as the reads of one batch. */
@ApiTags('Learner batches')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrollments/batches')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability(LEARNER_BATCH_CAPABILITY)
export class LearnerBatchListController {
  constructor(private readonly batches: LearnerBatchListService) {}

  @Get()
  @ApiOperation({ summary: "A school's onboarding batches, newest first" })
  @ApiNotFoundResponse({ description: 'No such school in your grants' })
  @ProjectedResponse(LearnerBatchListDto)
  list(@Req() req: Request, @Query() query: LearnerBatchListQueryDto) {
    return this.batches.list(learnerBatchActorOf(req), query);
  }
}
