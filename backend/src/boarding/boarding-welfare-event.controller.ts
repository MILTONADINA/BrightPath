import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { BoardingApiController } from './boarding-api-controller.decorator';
import {
  ApiOperation,
  ApiResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
} from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { BOARDING_WELFARE_READ_ROLES } from './boarding-welfare.access';
import {
  ListWelfareEventsQueryDto,
  RecordWelfareEventDto,
} from './dto/boarding-welfare.dto';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import {
  listWelfareEvents,
  recordWelfareEvent,
} from './boarding-welfare-event.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import {
  BoardingWelfareEventPageView,
  BoardingWelfareEventView,
} from './dto/boarding-residence-response.dto';

/** Confidential welfare support events (BP-BOARDING-WELFARE-001). Never on the dashboard. */
@BoardingApiController()
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingWelfareEventController {
  constructor(private readonly prisma: PrismaService) {}

  // The role list is a coarse prefilter only; the welfare capability for the
  // learner's placement dormitory decides every write and read (CTO 2026-11-10).
  @Post('welfare-events')
  @Roles(...BOARDING_WELFARE_READ_ROLES)
  @ApiOperation({
    summary:
      'Record a confidential welfare support event; requires the WELFARE_WRITE capability for the learner (idempotent by intent_id; grants no disciplinary or clinical authority)',
  })
  @ApiResponse({
    status: 201,
    type: BoardingWelfareEventView,
    description: 'Welfare support event recorded',
  })
  @ApiConflictResponse({ description: 'INTENT_CONFLICT' })
  @ApiForbiddenResponse({
    description: 'No welfare capability for the learner',
  })
  @ApiNotFoundResponse({ description: 'Learner not found in scope' })
  recordWelfareEvent(
    @Body() data: RecordWelfareEventDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return recordWelfareEvent(
      this.prisma,
      tenantId,
      actorId,
      data,
      boardingRequestScope(req),
    );
  }

  @Get('welfare-events')
  @Roles(...BOARDING_WELFARE_READ_ROLES)
  @ApiOperation({
    summary:
      'Read welfare support events for one learner; requires the WELFARE_READ capability; every read is audited; keyset cursor, at most 100 per page',
  })
  @ApiResponse({
    status: 200,
    type: BoardingWelfareEventPageView,
    description: 'Welfare support events page (data, meta.nextCursor)',
  })
  @ApiForbiddenResponse({
    description: 'No welfare capability for the learner',
  })
  @ApiNotFoundResponse({ description: 'Learner not found in scope' })
  listWelfareEvents(
    @Query() query: ListWelfareEventsQueryDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return listWelfareEvents(
      this.prisma,
      tenantId,
      actorId,
      query,
      boardingRequestScope(req),
    );
  }
}
