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
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import type { AuthenticatedRequest } from '../types/express';
import { InvitationsManagementService } from './invitations-management.service';
import { requireActorId } from '../common/require-actor-id';
import { InvitationListResponseDto } from './dto/list-response.dto';
import { ListInvitationsQueryDto } from './dto/list-query.dto';

/**
 * Top-level invitation management surface consumed by the portal:
 *   GET  /invitations            (staff/departments — list pending invitations)
 *   POST /invitations/:id/resend (ResendInvitationDialog — re-issue + re-email)
 *   POST /invitations/:id/cancel (PendingInvitationsTab — soft-cancel)
 *
 * Both are tenant-scoped to the caller's JWT tenant and restricted to admins.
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

  @Post(':id/resend')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({
    summary:
      'Resend an invitation (re-issue token with a new 72h expiry + re-email)',
  })
  @ApiOkResponse({
    description:
      'Invitation re-issued with a new 72-hour token and re-sent. success is false, with notification_error set, when the email was not delivered; the previous link no longer works either way',
  })
  @ApiBadRequestResponse({ description: 'Invalid invitation id' })
  @ApiNotFoundResponse({ description: 'Invitation not found in this tenant' })
  @ApiConflictResponse({
    description:
      'Invitation is not pending, has no email, or changed concurrently; only pending invitations can be resent',
  })
  resend(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.resend(
      id,
      req.user?.tenant_id,
      requireActorId(req.user?.sub ?? req.user?.userId),
    );
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Cancel an invitation (soft-cancel)' })
  cancel(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.cancelInvitation(
      id,
      req.user?.tenant_id,
      requireActorId(req.user?.sub ?? req.user?.userId),
    );
  }
}
