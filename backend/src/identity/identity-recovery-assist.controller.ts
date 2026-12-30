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
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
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
import { RecoveryAssistGate } from './identity-recovery-assist.gate';
import { IdentityRecoveryAssistService } from './identity-recovery-assist.service';
import { OneTimeLinkResponse } from './one-time-link-response.decorator';
import { invitationIssuerContext } from './identity-invitation-issuer-context.helper';
import {
  IdentityRecoveryLinkIssueDto,
  IdentityRecoveryLinkIssuedDto,
} from './dto/identity-recovery-link.dto';

/**
 * BP-IDENTITY-RECOVERY-ASSIST-001 (owner ruling O10, email off): a school
 * administrator hands a one-time reset link to a member of their own school.
 * Order: release gate, then the role-grant capability at the named school,
 * then the purpose-bound fresh re-authentication, before any account is read.
 */
@ApiTags('Identity')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({
  description: 'Operation disabled, or account not found (uniform)',
})
@Controller('identity/users')
@UseGuards(SupabaseGuard, RolesGuard)
export class IdentityRecoveryAssistController {
  constructor(private readonly assist: IdentityRecoveryAssistService) {}

  @Post(':userId/recovery-link')
  @HttpCode(HttpStatus.CREATED)
  @OneTimeLinkResponse() // INV-SEC-220: one-time link; no-store, never idempotency-cached.
  @SkipRoles() // Authority is the role grant, checked by SchoolCapabilityGuard.
  @SchoolCapability('BP-IDENTITY-RECOVERY-ASSIST-001')
  @UseGuards(RecoveryAssistGate, SchoolCapabilityGuard, RecentReauthGuard)
  @ApiOperation({
    summary: 'Create a one-time password-reset link for a member of the school',
  })
  @ApiCreatedResponse({ type: IdentityRecoveryLinkIssuedDto })
  @ApiTooManyRequestsResponse({ description: 'Hourly cap per account reached' })
  issue(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() body: IdentityRecoveryLinkIssueDto,
    @Req() req: RoleScopedRequest,
  ): Promise<IdentityRecoveryLinkIssuedDto> {
    return this.assist.issue(invitationIssuerContext(req), userId, body);
  }
}
