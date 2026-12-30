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
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import {
  LearnerMembershipBatchDto,
  LearnerMembershipPageQueryDto,
  LearnerMembershipResumeDto,
} from './dto/learner-membership.dto';
import {
  LearnerMembershipBatchPageDto,
  LearnerMembershipBatchResultDto,
} from './dto/learner-membership-batch-reentry.dto';
import { LearnerMembershipOperationGuard } from './learner-membership-operation.guard';
import {
  ApiLearnerMembershipController,
  LearnerMembershipRoute,
} from './learner-membership-route.helper';
import { ProgressionBatchService } from './progression-batch.service';

/**
 * Batches of already approved per-learner decisions (FR-010, FR-013,
 * US-22.5). Tenant and actor come from the verified token, the leaf from the
 * capability grant. Every route answers RELEASE.OPERATION.DISABLED until a
 * release profile admits it; every POST needs an Idempotency-Key bound to the
 * shared IdempotencyInterceptor, and each item is ZERO_OR_ONE under its own
 * stored item_intent_id.
 */
@ApiLearnerMembershipController()
@Controller('progression/batches')
@UseGuards(SupabaseGuard, LearnerMembershipOperationGuard)
export class ProgressionBatchesController {
  constructor(private readonly batches: ProgressionBatchService) {}

  @Post()
  @LearnerMembershipRoute('PROGRESSION_BATCH_CREATE')
  @ApiOperation({
    summary:
      'Apply approved decisions; each item has its own stable intent, effect and outcome',
  })
  @ApiCreatedResponse({
    type: LearnerMembershipBatchResultDto,
    description:
      'Per-item outcomes (succeeded, failed with reason class, skipped as already applied, not applied)',
  })
  create(@Body() dto: LearnerMembershipBatchDto, @Req() req: Request) {
    return this.batches.create(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Post(':id/resume')
  @LearnerMembershipRoute('PROGRESSION_BATCH_RESUME')
  @ApiOperation({
    summary:
      'Re-run only the items without an outcome, under their stored item identities',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({
    type: LearnerMembershipBatchResultDto,
    description: 'Per-item outcomes after the resume',
  })
  resume(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() _dto: LearnerMembershipResumeDto,
    @Req() req: Request,
  ) {
    return this.batches.resume(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      id,
    );
  }

  @Get()
  @LearnerMembershipRoute('PROGRESSION_BATCH_LIST')
  @ApiOperation({
    summary: 'Keyset page of batches at the caller leaf (limit <= 100)',
  })
  @ApiOkResponse({
    type: LearnerMembershipBatchPageDto,
    description: 'data, next_cursor and complete',
  })
  list(@Query() query: LearnerMembershipPageQueryDto, @Req() req: Request) {
    return this.batches.list(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      query,
    );
  }

  @Get(':id')
  @LearnerMembershipRoute('PROGRESSION_BATCH_READ')
  @ApiOperation({ summary: 'One batch with its per-item outcomes' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    type: LearnerMembershipBatchResultDto,
    description: 'Batch status, items and counts',
  })
  get(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.batches.get(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      id,
    );
  }
}
