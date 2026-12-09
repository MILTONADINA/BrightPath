import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import type { AuthenticatedRequest } from '../types/express';
import { InvitationsManagementService } from './invitations-management.service';
import { operationDisabled } from '../identity/identity-requirement-gate';
import { InvitationListResponseDto } from './dto/list-response.dto';
import { ListInvitationsQueryDto } from './dto/list-query.dto';

/**
 * Top-level invitation management surface consumed by the portal:
 *   GET  /invitations            (staff/departments — list pending invitations)
 *
 *   POST /invitations/:id/resend (disabled, O-21-2 / DC-3)
 *   POST /invitations/:id/cancel (disabled, O-21-2 / DC-3)
 *
 * Feature 96 FR-009: re-send is POST /invitations/:id/reissue
 * (InvitationReissueController); the legacy same-row resend no longer runs.
 * Feature 96 FR-007/FR-010/FR-011/FR-012: the legacy soft-cancel no longer
 * runs; the ONLY route that moves a pending invitation to a terminal
 * non-accepted state is POST /invitations/:id/revoke (InvitationRevokeController).
 *
 * Feature 21 O-21-2 / DC-3: the resend and cancel paths answer the registered
 * disabled-operation refusal (404 RELEASE.OPERATION.DISABLED) before any read
 * or write. The list is a tenant-scoped, admin-only, read-only view of legacy
 * rows until the contract step drops user_invitations_v2.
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

  /** O-21-2 / DC-3: no resend exists; the plaintext-token re-issue is denied. */
  @Post(':id/resend')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Disabled: legacy invitation resend (O-21-2)' })
  @ApiResponse({
    status: 404,
    description: 'Disabled operation (O-21-2): RELEASE.OPERATION.DISABLED',
  })
  resend(@Param('id', ParseUUIDPipe) _id: string): never {
    throw operationDisabled();
  }

  /** O-21-2 / DC-3: revoke goes through POST /identity/invitations/:id/revoke. */
  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Disabled: legacy invitation cancel (O-21-2)' })
  @ApiNotFoundResponse({
    description: 'Disabled operation (O-21-2): RELEASE.OPERATION.DISABLED',
  })
  cancel(@Param('id', ParseUUIDPipe) _id: string): never {
    throw operationDisabled();
  }
}
