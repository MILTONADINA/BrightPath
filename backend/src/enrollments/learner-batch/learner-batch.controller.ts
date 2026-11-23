import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiConsumes,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
} from '../../auth/role-grants/school-capability.guard';
import { LEARNER_BATCH_CAPABILITY } from './learner-batch-scope.helper';
import { Feature96LearnerBatchCreateDto } from './dto/learner-batch-create.dto';
import {
  Feature96LearnerBatchCancelDto,
  Feature96LearnerBatchCommitDto,
  Feature96LearnerBatchItemsQueryDto,
} from './dto/learner-batch-actions.dto';
import {
  Feature96LearnerBatchItemPageDto,
  Feature96LearnerBatchSummaryDto,
} from './dto/learner-batch-response.dto';
import { LearnerBatchService } from './learner-batch.service';
import { learnerBatchActorOf } from './learner-batch-actor.helper';
import { requestRoleScope } from '../../common/request-identity';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import {
  LearnerBatchOptionsDto,
  LearnerBatchOptionsQueryDto,
} from './dto/learner-batch-options.dto';

@ApiTags('Enrollments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiConsumes('application/json')
@Controller('enrollments/batches')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability(LEARNER_BATCH_CAPABILITY)
export class LearnerBatchController {
  constructor(private readonly batches: LearnerBatchService) {}
  @Post()
  @Throttle({ medium: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Validate a learner roster batch (no effect)' })
  @ApiCreatedResponse({ type: Feature96LearnerBatchSummaryDto })
  @ApiBadRequestResponse({ description: 'More than 1,500 items or malformed' })
  @ApiConflictResponse({ description: 'Idempotency key reused differently' })
  create(
    @Req() req: Request,
    @Body() dto: Feature96LearnerBatchCreateDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.batches.create(learnerBatchActorOf(req), dto, idempotencyKey);
  }

  @Post(':batchId/commit')
  @HttpCode(HttpStatus.OK)
  @Throttle({ medium: { limit: 60, ttl: 60000 } })
  @ApiOperation({ summary: 'Start or resume committing a batch (one chunk)' })
  @ApiOkResponse({ type: Feature96LearnerBatchSummaryDto })
  @ApiNotFoundResponse({ description: 'Batch not found in your school' })
  @ApiConflictResponse({
    description: 'Batch busy, cancelled or intent mismatch',
  })
  commit(
    @Req() req: Request,
    @Param('batchId', ParseUUIDPipe) batchId: string,
    @Body() dto: Feature96LearnerBatchCommitDto,
  ) {
    return this.batches.commit(
      learnerBatchActorOf(req),
      batchId,
      dto.intent_id,
    );
  }

  @Get('options')
  @ApiOperation({
    summary: 'School-scoped reference choices for a learner batch',
  })
  @ApiOkResponse({ type: LearnerBatchOptionsDto })
  options(
    @Req() req: Request & RoleScopedRequest,
    @Query() query: LearnerBatchOptionsQueryDto,
  ) {
    return this.batches.options(
      learnerBatchActorOf(req),
      requestRoleScope(req),
      query.organization_id,
    );
  }

  @Get(':batchId')
  @ApiOperation({ summary: 'Batch state and per-outcome counts' })
  @ApiOkResponse({ type: Feature96LearnerBatchSummaryDto })
  @ApiNotFoundResponse({ description: 'Batch not found in your school' })
  get(@Req() req: Request, @Param('batchId', ParseUUIDPipe) batchId: string) {
    return this.batches.get(learnerBatchActorOf(req), batchId);
  }
  @Get(':batchId/items')
  @ApiOperation({ summary: 'Page of batch items (<= 100) with outcomes' })
  @ApiOkResponse({ type: Feature96LearnerBatchItemPageDto })
  @ApiNotFoundResponse({ description: 'Batch not found in your school' })
  items(
    @Req() req: Request,
    @Param('batchId', ParseUUIDPipe) batchId: string,
    @Query() query: Feature96LearnerBatchItemsQueryDto,
  ) {
    return this.batches.items(learnerBatchActorOf(req), batchId, query);
  }
  @Post(':batchId/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Stop further items; committed items remain' })
  @ApiOkResponse({ type: Feature96LearnerBatchSummaryDto })
  @ApiNotFoundResponse({ description: 'Batch not found in your school' })
  cancel(
    @Req() req: Request,
    @Param('batchId', ParseUUIDPipe) batchId: string,
    @Body() dto: Feature96LearnerBatchCancelDto,
  ) {
    return this.batches.cancel(
      learnerBatchActorOf(req),
      batchId,
      dto.intent_id,
    );
  }
}
