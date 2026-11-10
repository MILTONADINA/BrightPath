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
} from '@nestjs/swagger';
import { BoardingExeatService } from './boarding-exeat.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { BOARDING_WELFARE_MANAGE_ROLES } from './boarding-welfare.access';
import { ExeatReasonDto } from './dto/boarding.dto';
import { DecideLeaveDto } from './dto/boarding-leave-review.dto';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * Human leave decisions (BP-BOARDING-LEAVE-APPROVE-001). Only the manage roles
 * reach these routes; a parent request or a requested time never grants leave.
 */
@BoardingApiController()
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingExeatReviewController {
  constructor(private readonly exeat: BoardingExeatService) {}

  @Post('leave-requests/:id/decision')
  @Roles(...BOARDING_WELFARE_MANAGE_ROLES)
  @ApiOperation({
    summary:
      'Approve or reject a leave request against the custody facts it was reviewed on',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Leave decision recorded' })
  @ApiConflictResponse({
    description:
      'CUSTODY_CHANGED, CUSTODY_REVIEW_REQUIRED, IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST or request no longer pending',
  })
  decideLeave(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: DecideLeaveDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    const scope = boardingRequestScope(req);
    const intent = {
      intentId: data.intent_id,
      custodySnapshotRef: data.custody_snapshot_ref ?? null,
    };
    if (data.decision === 'REJECT') {
      return this.exeat.rejectExeatRequest(
        id,
        tenantId,
        actorId,
        data.reason ?? '',
        scope,
        intent,
      );
    }
    return this.exeat.approveExeatRequest(id, tenantId, actorId, scope, intent);
  }

  @Post('leave-requests/:id/custody-review')
  @Roles(...BOARDING_WELFARE_MANAGE_ROLES)
  @ApiOperation({
    summary:
      'Record a fresh human custody review of a pending leave request with a reason',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Custody review recorded' })
  recordCustodyReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: ExeatReasonDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.exeat.recordCustodyReview(
      id,
      tenantId,
      data.reason,
      boardingRequestScope(req),
    );
  }
}
