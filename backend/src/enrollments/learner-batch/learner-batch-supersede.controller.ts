import {
  Body,
  Controller,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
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
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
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
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN)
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
    @Param('batchId', ParseUUIDPipe) batchId: string,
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
