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
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import { BoardingApiController } from './boarding-api-controller.decorator';
import {
  declareDietLimit,
  listDietLimits,
  withdrawDietLimit,
} from './boarding-diet-limit.helper';
import type { BoardingRequest } from './boarding-request-scope.helper';
import {
  DeclareDietLimitDto,
  DietLimitPageView,
  DietLimitView,
  ListDietLimitsQueryDto,
  WithdrawDietLimitDto,
} from './dto/boarding-diet-limit.dto';

/**
 * Feature 06 FR-014: a guardian's own diet-limit declarations. There is no role
 * list on purpose: the guardian link for the learner decides every call, and a
 * role name grants nothing.
 */
@BoardingApiController()
@Controller('boarding')
@UseGuards(SupabaseGuard)
export class BoardingDietLimitsController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('diet-limits')
  @ApiOperation({
    summary:
      'Declare a diet limit for your own learner (guardian link required; idempotent by intent_id)',
  })
  @ProjectedResponse(DietLimitView, {
    created: true,
    description: 'Diet limit declared',
  })
  @ApiNotFoundResponse({ description: 'Learner not found' })
  @ApiConflictResponse({ description: 'INTENT_CONFLICT' })
  @ApiUnprocessableEntityResponse({ description: 'Too many current limits' })
  declare(@Body() data: DeclareDietLimitDto, @Req() req: BoardingRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return declareDietLimit(this.prisma, tenantId, actorId, data);
  }

  @Get('diet-limits')
  @ApiOperation({
    summary:
      "Read your own learner's declared diet limits; keyset cursor, at most 100 per page",
  })
  @ProjectedResponse(DietLimitPageView, {
    description: 'Diet limits page (data, meta.nextCursor)',
  })
  @ApiNotFoundResponse({ description: 'Learner not found' })
  list(@Query() query: ListDietLimitsQueryDto, @Req() req: BoardingRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return listDietLimits(this.prisma, tenantId, actorId, query);
  }

  @Post('diet-limits/:id/withdraw')
  @ApiOperation({
    summary:
      'Withdraw a declared diet limit (idempotent by intent_id); the row is kept',
  })
  @ProjectedResponse(DietLimitView, {
    created: true,
    description: 'Diet limit withdrawn',
  })
  @ApiForbiddenResponse({
    description: 'Another current guardian declared this limit',
  })
  @ApiNotFoundResponse({ description: 'Diet limit not found' })
  @ApiConflictResponse({ description: 'INTENT_CONFLICT' })
  withdraw(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: WithdrawDietLimitDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    const { intent_id } = data;
    return withdrawDietLimit(this.prisma, tenantId, actorId, id, intent_id);
  }
}
