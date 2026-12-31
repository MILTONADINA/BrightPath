import { CanonicalParseUUIDPipe } from '../../common/validation/canonical-uuid';
import {
  Body,
  Controller,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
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
import { Feature96LearnerBatchSupersedeDto } from './dto/learner-batch-actions.dto';
import { Feature96LearnerBatchSupersessionDto } from './dto/learner-batch-response.dto';
import { LearnerBatchSupersedeService } from './learner-batch-supersede.service';
import { learnerBatchActorOf } from './learner-batch-actor.helper';

/** FR-005: append-only correction / exception / appeal on one batch item. */
@ApiTags('Enrollments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrollments/batches')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability(LEARNER_BATCH_CAPABILITY)
export class LearnerBatchSupersedeController {
  constructor(private readonly supersessions: LearnerBatchSupersedeService) {}

  @Post(':batchId/items/:itemIndex/supersede')
  @ApiOperation({ summary: 'Append a reasoned superseding outcome to an item' })
  @ApiCreatedResponse({ type: Feature96LearnerBatchSupersessionDto })
  @ApiNotFoundResponse({ description: 'Batch not found in your school' })
  @ApiConflictResponse({
    description: 'Item not supersedable or intent reused differently',
  })
  supersede(
    @Req() req: Request,
    @Param('batchId', CanonicalParseUUIDPipe) batchId: string,
    @Param('itemIndex', ParseIntPipe) itemIndex: number,
    @Body() dto: Feature96LearnerBatchSupersedeDto,
  ) {
    return this.supersessions.supersede(
      learnerBatchActorOf(req),
      batchId,
      itemIndex,
      dto,
    );
  }
}
