import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { InvitationManagementGuard } from './platform-invitation-list.controller';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { platformGrantActorOf } from '../auth/role-grants/role-grants.service';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import { InvitationReissueGate } from './identity-invitation-gates.guard';
import { OneTimeLinkResponse } from './one-time-link-response.decorator';
import { PlatformAdministratorInvitationLifecycleService } from './platform-administrator-invitation-lifecycle.service';
import {
  IdentityInvitationIssuedDto,
  IdentityInvitationIssuedWithLinkDto,
  IdentityInvitationReissueDto,
  IdentityInvitationRevokeDto,
} from './dto/identity-invitation.dto';

/**
 * Platform-scope control plane beside the operator's create: revoke and
 * re-issue of an administrator invitation of one named tenant. Release gate
 * first, then the step-up; authority is the live platform grant, checked in the
 * helper (INV-AUTHZ-352).
 */
@ApiTags('Identity')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({ description: 'No such administrator invitation' })
@ApiConflictResponse({
  description: 'The invitation changed or intent reused',
})
@Controller('platform/tenants/:tenantId/administrator-invitations')
@UseGuards(SupabaseGuard)
export class PlatformAdministratorInvitationLifecycleController {
  constructor(
    private readonly invitations: PlatformAdministratorInvitationLifecycleService,
  ) {}

  @Post(':id/revoke')
  @HttpCode(HttpStatus.OK)
  @UseGuards(
    InvitationReissueGate,
    PlatformOperatorGrantGuard,
    InvitationManagementGuard,
    RecentReauthGuard,
  )
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @RequireMfaProof()
  @ApiOperation({
    summary:
      'BP-INVITATION-REISSUE-001 (PLATFORM): a live platform operator revokes one pending administrator invitation of the named tenant',
  })
  @ApiOkResponse({ type: IdentityInvitationIssuedDto })
  @ProjectResponseOnto(IdentityInvitationIssuedDto)
  revoke(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: IdentityInvitationRevokeDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<IdentityInvitationIssuedDto> {
    return this.invitations.revoke(
      platformGrantActorOf(req),
      tenantId,
      id,
      body,
    );
  }

  @Post(':id/reissue')
  @HttpCode(HttpStatus.CREATED)
  @OneTimeLinkResponse() // INV-SEC-218: no-store, never idempotency-cached
  @UseGuards(
    InvitationReissueGate,
    PlatformOperatorGrantGuard,
    InvitationManagementGuard,
    RecentReauthGuard,
  )
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @RequireMfaProof()
  @ApiOperation({
    summary:
      'BP-INVITATION-REISSUE-001 (PLATFORM): replace one pending administrator invitation and show its new one-time link',
  })
  @ApiCreatedResponse({ type: IdentityInvitationIssuedWithLinkDto })
  @ProjectResponseOnto(IdentityInvitationIssuedWithLinkDto)
  reissue(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: IdentityInvitationReissueDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<IdentityInvitationIssuedWithLinkDto> {
    return this.invitations.reissue(
      platformGrantActorOf(req),
      tenantId,
      id,
      body,
    );
  }
}
