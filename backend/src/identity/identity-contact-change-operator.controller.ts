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
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { ContactChangeOperatorGate } from './identity-contact-change.guard';
import { IdentityContactChangeService } from './identity-contact-change.service';
import {
  IdentityContactChangeOperatorEvidenceDto,
  IdentityContactChangeViewDto,
} from './dto/identity-account.dto';

/**
 * US-21.4 / FR-027 (a), LB-06-F08: operator-assisted proof of a LOST old
 * channel. The role list only admits the route; authority is the
 * deny-by-default capability identity.contact.operator_assist with a
 * tenant-wide authorising scope (ContactChangeOperatorGate), then a fresh
 * re-authentication of the operator.
 */
@ApiTags('Identity')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Re-authentication required' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({ description: 'Operation disabled (uniform)' })
@ApiUnprocessableEntityResponse({ description: 'Neutral refusal' })
@ApiConflictResponse({ description: 'Step not available in this state' })
@Controller('identity/contact-changes')
@UseGuards(
  SupabaseGuard,
  RolesGuard,
  ContactChangeOperatorGate,
  RecentReauthGuard,
)
export class IdentityContactChangeOperatorController {
  constructor(private readonly changes: IdentityContactChangeService) {}

  @Post(':id/operator-evidence')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'Record call-back evidence for a lost old channel (LB-06-F08)',
  })
  @ApiOkResponse({ type: IdentityContactChangeViewDto })
  recordEvidence(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: IdentityContactChangeOperatorEvidenceDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.changes.recordOperatorEvidence(req, id, body);
  }

  @Post(':id/operator-confirm')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'Second-administrator confirmation of old-channel evidence',
  })
  @ApiOkResponse({ type: IdentityContactChangeViewDto })
  confirmEvidence(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.changes.confirmOperatorEvidence(req, id);
  }
}
