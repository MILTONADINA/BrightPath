import { Controller, Get, Query, UseGuards, Request } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiBadRequestResponse,
  ApiOkResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import type { AuthenticatedRequest } from '../types/express';
import { InvitationsManagementService } from './invitations-management.service';
import { InvitationListResponseDto } from './dto/list-response.dto';
import { ListInvitationsQueryDto } from './dto/list-query.dto';

/**
 * Top-level invitation management surface consumed by the portal:
 *   GET  /invitations            (staff/departments — list pending invitations)
 *
 * Feature 96 FR-009: the legacy same-row resend route is removed; re-send is
 * POST /invitations/:id/reissue (InvitationReissueController).
 * Feature 96 FR-007/FR-010/FR-011/FR-012: the legacy POST /invitations/:id/cancel
 * soft-cancel is retired. It bypassed the class gate, intent_id idempotency,
 * the revoke throttle, the id-only audit and version CAS, and answered with
 * distinguishable errors. The ONLY route that moves a pending invitation to a
 * terminal non-accepted state is POST /invitations/:id/revoke
 * (InvitationRevokeController).
 *
 * Tenant-scoped to the caller's JWT tenant and restricted to admins.
 */
@ApiTags('Onboarding')
@ApiBearerAuth('supabase-jwt')
@Controller('invitations')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
export class InvitationsController {
  constructor(private readonly service: InvitationsManagementService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'List invitations for the current tenant' })
  @ApiOkResponse({
    type: InvitationListResponseDto,
    description:
      'One cursor page, newest first: { data, meta: { total, limit, hasMore, nextCursor } }',
  })
  @ApiBadRequestResponse({
    description: 'Unknown status filter, malformed limit or cursor',
  })
  list(
    @Request() req: AuthenticatedRequest,
    @Query() query: ListInvitationsQueryDto,
  ) {
    return this.service.list(
      req.user?.tenant_id,
      query.status,
      req.user?.sub ?? req.user?.userId,
      query,
    );
  }
}
