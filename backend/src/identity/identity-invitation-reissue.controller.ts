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
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import {
  InvitationReissueGate,
  InvitationReissueCapabilityGuard,
} from './identity-invitation-gates.guard';
import { IdentityInvitationsService } from './identity-invitations.service';
import { OneTimeLinkResponse } from './one-time-link-response.decorator';
import { invitationIssuerContext } from './identity-invitation-issuer-context.helper';
import {
  IdentityInvitationIssuedWithLinkDto,
  IdentityInvitationReissueDto,
} from './dto/identity-invitation.dto';

/**
 * INV-SEC-221 (owner ruling O10, email off): recover a pending invitation whose
 * one-time link was lost by revoking it and issuing its replacement in one
 * transaction. Same order as issue: release gate, then BOTH capabilities (issue
 * and revoke) at the named school, then the purpose-bound step-up, before any
 * invitation is read.
 */
@ApiTags('Identity')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({
  description: 'Operation disabled or not found (uniform)',
})
@Controller('identity/invitations')
@UseGuards(SupabaseGuard, RolesGuard)
export class IdentityInvitationReissueController {
  constructor(private readonly invitations: IdentityInvitationsService) {}

  @Post(':id/reissue')
  @HttpCode(HttpStatus.CREATED)
  @OneTimeLinkResponse() // INV-SEC-221: one-time link; no-store, never idempotency-cached.
  @SkipRoles() // Authority is the role grant, checked by the capability guards.
  @SchoolCapability('BP-INVITATION-REISSUE-001')
  @UseGuards(
    InvitationReissueGate,
    SchoolCapabilityGuard,
    InvitationReissueCapabilityGuard,
    RecentReauthGuard,
  )
  @ApiOperation({
    summary: 'Replace one pending invitation and show its new one-time link',
  })
  @ApiCreatedResponse({ type: IdentityInvitationIssuedWithLinkDto })
  @ApiConflictResponse({
    description: 'The invitation changed or intent reused',
  })
  reissue(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: IdentityInvitationReissueDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.invitations.reissue(
      invitationIssuerContext(req),
      id,
      body,
      req.authorizedRoles ?? [],
      req,
    );
  }
}
