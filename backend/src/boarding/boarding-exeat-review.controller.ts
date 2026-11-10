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
import { BOARDING_WELFARE_MANAGE_ROLES } from './boarding-welfare.access';
import { ExeatReasonDto, RejectExeatDto } from './dto/boarding.dto';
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
@ApiTags('Boarding')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingExeatReviewController {
  constructor(private readonly exeat: BoardingExeatService) {}

  @Post('exeats/:id/approve')
  @Roles(...BOARDING_WELFARE_MANAGE_ROLES)
  @ApiOperation({
    summary:
      'Approve an exeat request against the custody facts it was reviewed on',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Exeat approved' })
  @ApiConflictResponse({
    description:
      'CUSTODY_CHANGED, CUSTODY_REVIEW_REQUIRED or request no longer pending',
  })
  approveExeat(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const approverId = requireActorId(req.user?.sub);
    return this.exeat.approveExeatRequest(
      id,
      tenantId,
      approverId,
      boardingRequestScope(req),
    );
  }

  @Post('exeats/:id/reject')
  @Roles(...BOARDING_WELFARE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Reject an exeat request' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Exeat rejected' })
  rejectExeat(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: RejectExeatDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.exeat.rejectExeatRequest(
      id,
      tenantId,
      data.reason,
      boardingRequestScope(req),
    );
  }

  @Post('exeats/:id/custody-review')
  @Roles(...BOARDING_WELFARE_MANAGE_ROLES)
  @ApiOperation({
    summary:
      'Record a fresh human custody review of a pending exeat request with a reason',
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

  @Post('exeats/:id/appeal')
  @Roles(...BOARDING_WELFARE_MANAGE_ROLES)
  @ApiOperation({
    summary:
      'Reopen a rejected exeat request for a fresh decision; the rejection and appeal reasons are kept',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Request reopened for decision' })
  @ApiConflictResponse({
    description: 'Only a rejected request can be appealed',
  })
  appealExeat(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: ExeatReasonDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.exeat.appealRejectedExeat(
      id,
      tenantId,
      data.reason,
      boardingRequestScope(req),
    );
  }
}
