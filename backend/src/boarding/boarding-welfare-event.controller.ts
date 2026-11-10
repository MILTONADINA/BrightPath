import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Req,
  ParseIntPipe,
  ParseUUIDPipe,
} from '@nestjs/common';
import { BoardingApiController } from './boarding-api-controller.decorator';
import {
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiConflictResponse,
} from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  BOARDING_WELFARE_AUDIENCE_ROLES,
  BOARDING_WELFARE_READ_ROLES,
} from './boarding-welfare.access';
import { RecordWelfareEventDto } from './dto/boarding-welfare.dto';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import {
  listWelfareEvents,
  recordWelfareEvent,
  WELFARE_EVENT_MAX_PAGE,
} from './boarding-welfare-event.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/** Confidential welfare support events (BP-BOARDING-WELFARE-001). Never on the dashboard. */
@BoardingApiController()
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingWelfareEventController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('welfare-events')
  @Roles(...BOARDING_WELFARE_AUDIENCE_ROLES)
  @ApiOperation({
    summary:
      'Record a confidential welfare support event for the purpose-limited audience (idempotent by intent_id; grants no disciplinary or clinical authority)',
  })
  @ApiResponse({ status: 201, description: 'Welfare support event recorded' })
  @ApiConflictResponse({ description: 'INTENT_CONFLICT' })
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
      'Read welfare support events for one learner (audience only; every read is audited; not found for anyone else)',
  })
  @ApiQuery({ name: 'learner_id', format: 'uuid', required: true })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiResponse({
    status: 200,
    description: 'Welfare support events, at most 100',
  })
  listWelfareEvents(
    @Query('learner_id', ParseUUIDPipe) learnerId: string,
    @Query('limit', new ParseIntPipe({ optional: true }))
    limit: number | undefined,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return listWelfareEvents(
      this.prisma,
      tenantId,
      actorId,
      learnerId,
      limit ?? WELFARE_EVENT_MAX_PAGE,
      req.authorizedRoles,
      boardingRequestScope(req),
    );
  }
}
