import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiConflictResponse, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiParam } from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import {
  LearnerMembershipHandoverResultDto,
  LearnerMembershipTransferAdmitDto,
  LearnerMembershipTransferAdmitResultDto,
  LearnerMembershipTransferCompensationDto,
  LearnerMembershipTransferDecisionDto,
  LearnerMembershipTransferDetailDto,
  LearnerMembershipTransferExportDto,
  LearnerMembershipTransferHandoverDto,
  LearnerMembershipTransferListQueryDto,
  LearnerMembershipTransferOpenDto,
  LearnerMembershipTransferPageDto,
  LearnerMembershipTransferSagaDto,
} from './dto/learner-membership-transfer.dto';
import { LearnerMembershipOperationGuard } from './learner-membership-operation.guard';
import { ApiLearnerMembershipController, LearnerMembershipRoute } from './learner-membership-route.helper';
import { TransferHandoverService } from './transfer-handover.service';
import { TransferInService } from './transfer-in.service';
import { RecordBoundaryTransferGate } from './transfer-route-merge.guard';
import { RECORD_BOUNDARY_OPERATIONS as RB } from '../common/capabilities/record-boundaries.capabilities';
import { TransferSagaService } from './transfer-saga.service';

const tenant = (req: Request) => requireTenantId(req.user?.tenant_id);
const actor = (req: Request) => requireActorId(req.user?.sub);

/**
 * External transfer saga routes (FR-011, FR-018, FR-019). Every stage is its
 * own ZERO_OR_ONE intent under an Idempotency-Key bound to the shared
 * IdempotencyInterceptor; every route answers RELEASE.OPERATION.DISABLED until
 * a release profile admits it.
 */
@ApiLearnerMembershipController()
@ApiConflictResponse({ description: 'TRANSFER.STAGE.NOT_ALLOWED, PROGRESSION.TRANSITION.CONFLICT or an idempotency conflict' })
@Controller('transfers')
@UseGuards(SupabaseGuard, LearnerMembershipOperationGuard)
export class TransfersController {
  constructor(
    private readonly sagas: TransferSagaService,
    private readonly transferIn: TransferInService,
    private readonly handovers: TransferHandoverService,
  ) {}

  @Post()
  @LearnerMembershipRoute('TRANSFER_OPEN')
  @RecordBoundaryTransferGate(RB.TRANSFER_REQUEST, { write: true })
  @ApiOperation({ summary: 'Open an external transfer request (a request grants no access)' })
  @ApiCreatedResponse({ type: LearnerMembershipTransferSagaDto, description: 'The saga in state requested' })
  open(@Body() dto: LearnerMembershipTransferOpenDto, @Req() req: Request) {
    return this.sagas.open(tenant(req), actor(req), dto);
  }

  @Post(':id/source-decision')
  @LearnerMembershipRoute('TRANSFER_SOURCE_DECISION')
  @RecordBoundaryTransferGate(RB.TRANSFER_SOURCE_DECIDE, { write: true })
  @ApiOperation({ summary: 'Record the source-side decision stage' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: LearnerMembershipTransferSagaDto, description: 'The saga after the stage' })
  sourceDecision(@Param('id', ParseUUIDPipe) id: string, @Body() dto: LearnerMembershipTransferDecisionDto, @Req() req: Request) {
    return this.sagas.decide(tenant(req), actor(req), id, 'source_decision', dto);
  }

  @Post(':id/destination-decision')
  @LearnerMembershipRoute('TRANSFER_DESTINATION_DECISION')
  @RecordBoundaryTransferGate(RB.TRANSFER_DESTINATION_DECIDE, { write: true })
  @ApiOperation({ summary: 'Record the destination-side decision stage' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: LearnerMembershipTransferSagaDto, description: 'The saga after the stage' })
  destinationDecision(@Param('id', ParseUUIDPipe) id: string, @Body() dto: LearnerMembershipTransferDecisionDto, @Req() req: Request) {
    return this.sagas.decide(tenant(req), actor(req), id, 'destination_decision', dto);
  }

  @Post(':id/handover')
  @LearnerMembershipRoute('TRANSFER_HANDOVER')
  @ApiOperation({ summary: 'Record effective handover, source closure, or the destination enrolment outcome' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: LearnerMembershipTransferSagaDto, description: 'completed is true only after destination enrolment' })
  handover(@Param('id', ParseUUIDPipe) id: string, @Body() dto: LearnerMembershipTransferHandoverDto, @Req() req: Request) {
    return this.sagas.handover(tenant(req), actor(req), id, dto);
  }

  @Post(':id/admit')
  @LearnerMembershipRoute('TRANSFER_ADMIT')
  @ApiOperation({ summary: 'Stage a minimum external record; a possible duplicate opens reconciliation' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: LearnerMembershipTransferAdmitResultDto, description: 'The saga and the staged record state' })
  admit(@Param('id', ParseUUIDPipe) id: string, @Body() dto: LearnerMembershipTransferAdmitDto, @Req() req: Request) {
    return this.transferIn.admit(tenant(req), actor(req), id, dto);
  }

  @Post(':id/export')
  @LearnerMembershipRoute('TRANSFER_EXPORT')
  @ApiOperation({ summary: 'Issue the minimum approved handover packet to the confirmed destination' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: LearnerMembershipHandoverResultDto, description: 'Packet values (returned once) and the saga' })
  export(@Param('id', ParseUUIDPipe) id: string, @Body() dto: LearnerMembershipTransferExportDto, @Req() req: Request) {
    return this.handovers.issue(tenant(req), actor(req), id, dto);
  }

  @Post(':id/compensations')
  @LearnerMembershipRoute('TRANSFER_COMPENSATE')
  @ApiOperation({ summary: 'Append a compensation; source history is never erased' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: LearnerMembershipTransferSagaDto, description: 'The saga in state compensated' })
  compensate(@Param('id', ParseUUIDPipe) id: string, @Body() dto: LearnerMembershipTransferCompensationDto, @Req() req: Request) {
    return this.sagas.compensate(tenant(req), actor(req), id, dto);
  }

  @Get()
  @LearnerMembershipRoute('TRANSFER_LIST')
  @ApiOperation({ summary: 'Keyset page of transfer sagas at the caller leaf (limit <= 100)' })
  @ApiOkResponse({ type: LearnerMembershipTransferPageDto, description: 'data, next_cursor and complete' })
  list(@Query() query: LearnerMembershipTransferListQueryDto, @Req() req: Request) {
    return this.sagas.list(tenant(req), actor(req), query);
  }

  @Get(':id')
  @LearnerMembershipRoute('TRANSFER_READ')
  @RecordBoundaryTransferGate(RB.TRANSFER_READ, { write: false })
  @ApiOperation({ summary: 'One saga with its stages (no learner profile, no staged packet)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: LearnerMembershipTransferDetailDto, description: 'Saga state and stage history' })
  get(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.sagas.get(tenant(req), actor(req), id);
  }
}
