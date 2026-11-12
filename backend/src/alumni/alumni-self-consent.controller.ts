import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { AlumniSelfConsentService } from './alumni-self-consent.service';
import {
  ALUMNI_GRANT_WRITE_LIMIT as LIMIT,
  subjectFromRequest as who,
} from './alumni-consent-context.helper';
import {
  AlumniProfileConsentDirectoryTransitionResponseDto as TransitionResponse,
  AlumniProfileConsentFieldGrantResponseDto as FieldGrantResponse,
  AlumniProfileConsentFieldParamDto,
  AlumniProfileConsentGrantDto,
  AlumniProfileConsentOwnProfileDto,
  AlumniProfileConsentPublishDto,
  AlumniProfileConsentPurposeGrantResponseDto as PurposeGrantResponse,
  AlumniProfileConsentPurposeParamDto,
  AlumniProfileConsentRevokeDto,
  AlumniProfileConsentTransitionDto,
  AlumniProfileConsentVisibilityDto,
  AlumniProfileConsentVisibilityRevokeDto,
} from './dto/alumni-profile-consent.dto';

/**
 * BPB-ALUMNI-PROFILE-CONSENT subject routes: grants, field visibility and
 * directory publication for the adult alumnus. Subject authority, not a staff
 * role, authorizes these (@SkipRoles keeps authentication, drops the role
 * gate, as /gdpr/me does). The subject surface is CLOSED in this build
 * (capability file, OWNER-GRANT-001 / LB-08): every route answers the same
 * 404 as an unbound login before any domain read. Mutations carry a body
 * `intent_id` and the shared `Idempotency-Key` header.
 */
@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiNotFoundResponse({ description: 'No alumnus is bound to this login' })
@Controller('alumni/me')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class AlumniSelfConsentController {
  constructor(private readonly self: AlumniSelfConsentService) {}

  @Get('profile')
  @ApiOperation({ summary: 'Read own profile, grant and directory states' })
  @ApiOkResponse({ type: AlumniProfileConsentOwnProfileDto })
  profile(@Req() req: RoleScopedRequest) {
    return this.self.ownProfile(...who(req));
  }

  @Put('grants/:purpose')
  @Throttle(LIMIT)
  @ApiOperation({ summary: 'Create or replace one purpose grant (versioned)' })
  @ApiOkResponse({ type: PurposeGrantResponse })
  putGrant(
    @Param() params: AlumniProfileConsentPurposeParamDto,
    @Body() dto: AlumniProfileConsentGrantDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.self.putGrant(...who(req), params.purpose, dto);
  }

  @Delete('grants/:purpose')
  @Throttle(LIMIT)
  @ApiOperation({ summary: 'Revoke one purpose grant; others are untouched' })
  @ApiOkResponse({ type: PurposeGrantResponse })
  revokeGrant(
    @Param() params: AlumniProfileConsentPurposeParamDto,
    @Body() dto: AlumniProfileConsentRevokeDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.self.revokeGrant(...who(req), params.purpose, dto);
  }

  @Put('visibility/:field')
  @Throttle(LIMIT)
  @ApiOperation({ summary: 'Set one field audience, purpose and window' })
  @ApiOkResponse({ type: FieldGrantResponse })
  putVisibility(
    @Param() params: AlumniProfileConsentFieldParamDto,
    @Body() dto: AlumniProfileConsentVisibilityDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.self.putVisibility(...who(req), params.field, dto);
  }

  @Delete('visibility/:field')
  @Throttle(LIMIT)
  @ApiOperation({ summary: 'Revoke one field visibility grant' })
  @ApiOkResponse({ type: FieldGrantResponse })
  revokeVisibility(
    @Param() params: AlumniProfileConsentFieldParamDto,
    @Body() dto: AlumniProfileConsentVisibilityRevokeDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.self.revokeVisibility(...who(req), params.field, dto);
  }

  @Post('directory/publish')
  @HttpCode(HttpStatus.OK)
  @Throttle(LIMIT)
  @ApiOperation({ summary: 'Publish own profile under an explicit grant' })
  @ApiOkResponse({ type: TransitionResponse })
  publish(
    @Body() dto: AlumniProfileConsentPublishDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.self.publish(...who(req), dto);
  }

  @Post('directory/withdraw')
  @HttpCode(HttpStatus.OK)
  @Throttle(LIMIT)
  @ApiOperation({ summary: 'Withdraw own profile and its directory grant' })
  @ApiOkResponse({ type: TransitionResponse })
  withdraw(
    @Body() dto: AlumniProfileConsentTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.self.withdraw(...who(req), dto);
  }
}
