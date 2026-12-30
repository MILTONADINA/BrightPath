import {
  Body,
  Inject,
  Optional,
  CanActivate,
  Controller,
  type ExecutionContext,
  HttpCode,
  HttpStatus,
  Injectable,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { platformGrantActorOf } from '../auth/role-grants/role-grants.service';
import { assertRouteRequirementAdmitted } from './identity-route-admission.helper';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../release-authority/staging-boot-policy.loader';
import { IdentityInvitationsService } from './identity-invitations.service';
import { OneTimeLinkResponse } from './one-time-link-response.decorator';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import { PlatformAdministratorInvitationIssueDto } from './dto/platform-administrator-invitation.dto';
import { IdentityInvitationIssuedWithLinkDto } from './dto/identity-invitation.dto';

/** Release gate (FR-005, INV-AUTHZ-190), listed before the step-up guard. */
@Injectable()
export class PlatformInvitationGate implements CanActivate {
  constructor(
    @Optional()
    @Inject(RELEASE_ADMISSION_SET)
    private readonly release: ReleaseAdmissionSet = EMPTY_RELEASE_ADMISSION,
  ) {}
  canActivate(context?: ExecutionContext): boolean {
    assertRouteRequirementAdmitted(
      'BP-INVITATION-ISSUE-001',
      this.release,
      context,
    );
    return true;
  }
}

/**
 * Platform-scope control plane: the operator invites the first administrator
 * of a school. Authority is the live platform grant, checked in the helper.
 */
@ApiTags('Identity')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/tenants/:tenantId/administrator-invitations')
@UseGuards(SupabaseGuard)
export class PlatformAdministratorInvitationsController {
  constructor(private readonly invitations: IdentityInvitationsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @OneTimeLinkResponse() // INV-SEC-218: no-store, never idempotency-cached
  @UseGuards(PlatformInvitationGate, RecentReauthGuard)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @RequireMfaProof()
  @ApiOperation({
    summary:
      'BP-INVITATION-ISSUE-001 (PLATFORM): a live platform operator invites a school administrator into one validated tenant and leaf school',
  })
  @ApiCreatedResponse({ type: IdentityInvitationIssuedWithLinkDto })
  @ProjectResponseOnto(IdentityInvitationIssuedWithLinkDto)
  issue(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() body: PlatformAdministratorInvitationIssueDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<IdentityInvitationIssuedWithLinkDto> {
    return this.invitations.issuePlatformAdministrator(
      platformGrantActorOf(req),
      tenantId,
      body,
    );
  }
}
