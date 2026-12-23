import { CanonicalParseUUIDPipe } from '../../common/validation/canonical-uuid';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
} from '../../auth/role-grants/school-capability.guard';
import { learnerBatchActorOf } from '../learner-batch/learner-batch-actor.helper';
import {
  Feature96LearnerBatchCommitDto,
  Feature96LearnerBatchCancelDto,
  Feature96LearnerBatchItemsQueryDto,
} from '../learner-batch/dto/learner-batch-actions.dto';
import { Feature96LearnerBatchItemPageDto } from '../learner-batch/dto/learner-batch-response.dto';
import { EnrolmentBatchCreateDto } from './enrolment-batch.dto';
import { EnrolmentBatchSummaryDto } from './enrolment-batch-response.dto';
import { EnrolmentBatchService } from './enrolment-batch.service';
import { ProjectResponseOnto } from '../../common/validation/response-projection';

@ApiTags('Enrolment batches')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({
  description: 'Requires BP-ENROLMENT-BATCH-001 in this school',
})
@Controller('enrolment-batches')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-ENROLMENT-BATCH-001')
export class EnrolmentBatchController {
  constructor(private readonly batches: EnrolmentBatchService) {}

  @Post()
  @Throttle({ medium: { limit: 10, ttl: 60000 } })
  @ApiOperation({
    summary:
      'Validate at most 1,500 existing learners for one cohort; no membership effect',
  })
  @ApiCreatedResponse({ type: EnrolmentBatchSummaryDto })
  @ProjectResponseOnto(EnrolmentBatchSummaryDto)
  create(@Req() req: Request, @Body() dto: EnrolmentBatchCreateDto) {
    return this.batches.create(learnerBatchActorOf(req), dto);
  }

  @Post(':batchId/commit')
  @HttpCode(200)
  @Throttle({ medium: { limit: 60, ttl: 60000 } })
  @ApiOperation({
    summary:
      'Commit or resume one bounded chunk of existing-learner memberships',
  })
  @ApiOkResponse({ type: EnrolmentBatchSummaryDto })
  @ProjectResponseOnto(EnrolmentBatchSummaryDto)
  commit(
    @Req() req: Request,
    @Param('batchId', CanonicalParseUUIDPipe) batchId: string,
    @Body() dto: Feature96LearnerBatchCommitDto,
  ) {
    return this.batches.commit(
      learnerBatchActorOf(req),
      batchId,
      dto.intent_id,
    );
  }

  @Get(':batchId')
  @ApiOperation({ summary: 'Read an independently authorized enrolment batch' })
  @ApiOkResponse({ type: EnrolmentBatchSummaryDto })
  @ProjectResponseOnto(EnrolmentBatchSummaryDto)
  get(
    @Req() req: Request,
    @Param('batchId', CanonicalParseUUIDPipe) batchId: string,
  ) {
    return this.batches.get(learnerBatchActorOf(req), batchId);
  }

  @Get(':batchId/items')
  @ApiOperation({
    summary: 'Read at most 100 enrolment item outcomes and policy reasons',
  })
  @ApiOkResponse({ type: Feature96LearnerBatchItemPageDto })
  @ProjectResponseOnto(Feature96LearnerBatchItemPageDto)
  items(
    @Req() req: Request,
    @Param('batchId', CanonicalParseUUIDPipe) batchId: string,
    @Query() query: Feature96LearnerBatchItemsQueryDto,
  ) {
    return this.batches.items(learnerBatchActorOf(req), batchId, query);
  }

  @Post(':batchId/cancel')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Stop pending enrolments without reversing committed memberships',
  })
  @ApiOkResponse({ type: EnrolmentBatchSummaryDto })
  @ProjectResponseOnto(EnrolmentBatchSummaryDto)
  cancel(
    @Req() req: Request,
    @Param('batchId', CanonicalParseUUIDPipe) batchId: string,
    @Body() dto: Feature96LearnerBatchCancelDto,
  ) {
    return this.batches.cancel(
      learnerBatchActorOf(req),
      batchId,
      dto.intent_id,
    );
  }
}
