import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiConflictResponse,
} from '@nestjs/swagger';
import { BoardingExeatService } from './boarding-exeat.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { BOARDING_WELFARE_READ_ROLES } from './boarding-welfare.access';
import { RecordDepartureDto, RecordReturnDto } from './dto/boarding.dto';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/** Custody transitions at the gate (BP-BOARDING-DEPART-001). Approval never implies departure. */
@ApiTags('Boarding')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingExeatCustodyController {
  constructor(private readonly exeat: BoardingExeatService) {}

  @Post('exeats/:id/departures')
  @Roles(...BOARDING_WELFARE_READ_ROLES)
  @ApiOperation({
    summary:
      'Record the actual departure of a learner on an approved leave (idempotent by intent_id)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Departure recorded' })
  @ApiConflictResponse({
    description:
      'TRANSITION_OUT_OF_ORDER, ALREADY_DEPARTED, INTENT_CONFLICT or CUSTODY_CHANGED',
  })
  recordDeparture(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: RecordDepartureDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.exeat.recordDeparture(
      id,
      tenantId,
      actorId,
      data,
      boardingRequestScope(req),
    );
  }

  @Post('exeats/:id/return')
  @Roles(...BOARDING_WELFARE_READ_ROLES)
  @ApiOperation({
    summary:
      'Record the observed return of a departed learner (idempotent by intent_id; the arrival time is observed, not expected)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Return recorded' })
  @ApiConflictResponse({
    description:
      'TRANSITION_OUT_OF_ORDER or ALREADY_RETURNED; the discrepancy is kept for reconciliation',
  })
  recordExeatReturn(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: RecordReturnDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.exeat.recordExeatReturn(
      id,
      tenantId,
      actorId,
      data,
      boardingRequestScope(req),
    );
  }
}
