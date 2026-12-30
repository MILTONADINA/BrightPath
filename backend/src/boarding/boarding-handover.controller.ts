import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import { BoardingApiController } from './boarding-api-controller.decorator';
import {
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiConflictResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  BOARDING_WELFARE_MANAGE_ROLES,
  BOARDING_WELFARE_READ_ROLES,
} from './boarding-welfare.access';
import {
  CreateRecipientAuthorizationDto,
  DisputeRecipientAuthorizationDto,
  RecordHandoverDto,
} from './dto/boarding-handover.dto';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { createRecipientAuthorization } from './boarding-recipient-authorization.helper';
import { disputeRecipientAuthorization } from './boarding-recipient-dispute.helper';
import { recordHandover } from './boarding-handover.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import {
  BoardingHandoverDisputeView,
  BoardingHandoverView,
  BoardingRecipientAuthorizationView,
} from './dto/boarding-custody-response.dto';

/** Custody handover to an explicitly authorized recipient (BP-BOARDING-HANDOVER-001). */
@BoardingApiController()
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingHandoverController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('recipient-authorizations')
  @Roles(...BOARDING_WELFARE_MANAGE_ROLES)
  @ApiOperation({
    summary:
      'Grant a named recipient explicit authority to take a learner into custody (idempotent by intent_id)',
  })
  @ApiResponse({
    status: 201,
    type: BoardingRecipientAuthorizationView,
    description: 'Recipient authorization recorded',
  })
  @ApiConflictResponse({ description: 'INTENT_CONFLICT' })
  createRecipientAuthorization(
    @Body() data: CreateRecipientAuthorizationDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return createRecipientAuthorization(
      this.prisma,
      tenantId,
      actorId,
      data,
      boardingRequestScope(req),
    );
  }

  @Post('recipient-authorizations/:id/dispute')
  @Roles(...BOARDING_WELFARE_MANAGE_ROLES)
  @ApiOperation({
    summary:
      'Dispute a recipient authority; opens a human safety case and blocks handover to that recipient',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: BoardingHandoverDisputeView,
    description: 'Dispute case opened',
  })
  @ApiConflictResponse({ description: 'ALREADY_DISPUTED or INTENT_CONFLICT' })
  disputeRecipientAuthorization(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: DisputeRecipientAuthorizationDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return disputeRecipientAuthorization(
      this.prisma,
      id,
      tenantId,
      actorId,
      data,
      boardingRequestScope(req),
    );
  }

  @Post('handovers')
  @Roles(...BOARDING_WELFARE_READ_ROLES)
  @ApiOperation({
    summary:
      'Record custody handover of a learner to an active, authorized recipient (idempotent by intent_id)',
  })
  @ApiResponse({
    status: 201,
    type: BoardingHandoverView,
    description: 'Handover recorded',
  })
  @ApiConflictResponse({
    description:
      'ALREADY_HANDED_OVER, INTENT_CONFLICT, CUSTODY_CHANGED or DISPUTED',
  })
  @ApiUnprocessableEntityResponse({
    description: 'RECIPIENT_NOT_AUTHORIZED or SEPARATION_OF_DUTIES',
  })
  recordHandover(@Body() data: RecordHandoverDto, @Req() req: BoardingRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return recordHandover(
      this.prisma,
      data.leave_id,
      tenantId,
      actorId,
      data,
      boardingRequestScope(req),
    );
  }
}
