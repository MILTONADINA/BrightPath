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
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import * as dtos from './dto/learner-membership-transfer.dto';
import { LearnerMembershipOperationGuard } from './learner-membership-operation.guard';
import { LearnerMembershipRoute } from './learner-membership-route.helper';
import { TransferHandoverService } from './transfer-handover.service';
import { TransferInService } from './transfer-in.service';
import { RecordBoundaryTransferGate } from './transfer-route-merge.guard';
import { RECORD_BOUNDARY_OPERATIONS as RB } from '../common/capabilities/record-boundaries.capabilities';
import { TransferSagaService } from './transfer-saga.service';
import * as docs from './transfers.controller.docs';
import { actor, tenant } from './transfers-request.helper';

/**
 * External transfer saga routes (FR-011, FR-018, FR-019). Every stage is its
 * own ZERO_OR_ONE intent under an Idempotency-Key bound to the shared
 * IdempotencyInterceptor; every route answers RELEASE.OPERATION.DISABLED until
 * a release profile admits it.
 */
@docs.TransfersControllerDocs()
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
  @docs.ApiOpenCreated()
  open(
    @Body() dto: dtos.LearnerMembershipTransferOpenDto,
    @Req() req: Request,
  ) {
    return this.sagas.open(tenant(req), actor(req), dto);
  }

  @Post(':id/source-decision')
  @LearnerMembershipRoute('TRANSFER_SOURCE_DECISION')
  @RecordBoundaryTransferGate(RB.TRANSFER_SOURCE_DECIDE, { write: true })
  @docs.ApiSourceDecisionCreated()
  sourceDecision(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: dtos.LearnerMembershipTransferDecisionDto,
    @Req() req: Request,
  ) {
    return this.sagas.decide(
      tenant(req),
      actor(req),
      id,
      'source_decision',
      dto,
    );
  }

  @Post(':id/destination-decision')
  @LearnerMembershipRoute('TRANSFER_DESTINATION_DECISION')
  @RecordBoundaryTransferGate(RB.TRANSFER_DESTINATION_DECIDE, { write: true })
  @docs.ApiDestinationDecisionCreated()
  destinationDecision(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: dtos.LearnerMembershipTransferDecisionDto,
    @Req() req: Request,
  ) {
    return this.sagas.decide(
      tenant(req),
      actor(req),
      id,
      'destination_decision',
      dto,
    );
  }

  @Post(':id/handover')
  @LearnerMembershipRoute('TRANSFER_HANDOVER')
  @docs.ApiHandoverCreated()
  handover(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: dtos.LearnerMembershipTransferHandoverDto,
    @Req() req: Request,
  ) {
    return this.sagas.handover(tenant(req), actor(req), id, dto);
  }

  @Post(':id/admit')
  @LearnerMembershipRoute('TRANSFER_ADMIT')
  @docs.ApiAdmitCreated()
  admit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: dtos.LearnerMembershipTransferAdmitDto,
    @Req() req: Request,
  ) {
    return this.transferIn.admit(tenant(req), actor(req), id, dto);
  }

  @Post(':id/export')
  @LearnerMembershipRoute('TRANSFER_EXPORT')
  @docs.ApiExportCreated()
  export(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: dtos.LearnerMembershipTransferExportDto,
    @Req() req: Request,
  ) {
    return this.handovers.issue(tenant(req), actor(req), id, dto);
  }

  @Post(':id/compensations')
  @LearnerMembershipRoute('TRANSFER_COMPENSATE')
  @docs.ApiCompensateCreated()
  compensate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: dtos.LearnerMembershipTransferCompensationDto,
    @Req() req: Request,
  ) {
    return this.sagas.compensate(tenant(req), actor(req), id, dto);
  }

  @Get()
  @LearnerMembershipRoute('TRANSFER_LIST')
  @docs.ApiListOk()
  list(
    @Query() query: dtos.LearnerMembershipTransferListQueryDto,
    @Req() req: Request,
  ) {
    return this.sagas.list(tenant(req), actor(req), query);
  }

  @Get(':id')
  @LearnerMembershipRoute('TRANSFER_READ')
  @RecordBoundaryTransferGate(RB.TRANSFER_READ, { write: false })
  @docs.ApiGetOk()
  get(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.sagas.get(tenant(req), actor(req), id);
  }
}
