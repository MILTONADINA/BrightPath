import {
  Body,
  Controller,
  Param,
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
  ApiHeader,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles } from '../../auth/roles.decorator';
import { DISCIPLINE_MANAGE_ROLES } from '../disciplinary-access';
import {
  ConductMeasureReviewDto,
  ConductMeasureReviewResponseDto,
} from '../dto/conduct-measure-review.dto';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import { ConductMeasureReviewService } from './conduct-measure-review.service';
import { CONDUCT_MUTATION_THROTTLE } from './conduct-throttle';

/**
 * FR-002 / US-60.2: independent review, extension or end of an emergency
 * protective measure. The role label only admits the route; authority is the
 * reviewer's safety-authority assignment row for the measure's school.
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConductMeasureReviewController {
  constructor(private readonly reviews: ConductMeasureReviewService) {}

  @Post('protective-measures/:id/review')
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({
    summary: 'Independently review, extend or end a protective measure',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: 'Request idempotency key (24 h); intent_id is the backstop',
  })
  @ApiCreatedResponse({
    description: 'Review recorded or replayed',
    type: ConductMeasureReviewResponseDto,
  })
  @ApiForbiddenResponse({
    description:
      'No safety authority, or the reviewer is the measure author or its safety authority (CONDUCT.MEASURE_REVIEW.CONFLICTED)',
  })
  @ApiNotFoundResponse({
    description: 'Measure not found in the reviewer schools',
  })
  @ApiConflictResponse({
    description:
      'Measure ended or expired (only end allowed), or intent_id reused with a different request',
  })
  @ApiUnprocessableEntityResponse({
    description:
      'Extension window invalid, or conflict check missing or declared',
  })
  review(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConductMeasureReviewDto,
    @Req() req: Request,
  ): Promise<ConductMeasureReviewResponseDto> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.reviews.review(tenantId, actorId, id, dto);
  }
}
