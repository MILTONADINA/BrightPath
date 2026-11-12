import { Body, Controller, Param, Put, Req, UseGuards } from '@nestjs/common';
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
  ALUMNI_CONTACT_WRITE_LIMIT,
  ALUMNI_GRANT_WRITE_LIMIT,
  subjectFromRequest as who,
} from './alumni-consent-context.helper';
import {
  AlumniProfileConsentAchievementsDto,
  AlumniProfileConsentBiographyDto,
  AlumniProfileConsentContactDto,
  AlumniProfileConsentContactKindParamDto,
  AlumniProfileConsentContactStateDto,
  AlumniProfileConsentExternalLinkDto,
  AlumniProfileConsentExternalLinkVersionDto,
  AlumniProfileConsentFieldVersionDto,
} from './dto/alumni-profile-consent.dto';

/**
 * BPB-ALUMNI-PROFILE-CONSENT subject profile values: contact partition
 * (FR-008), biography and achievements (FR-013) and external profile link
 * (FR-009). Values are stored but disclosed only under their own field grants;
 * responses never echo a contact value. The subject surface is CLOSED in this
 * build (capability file): every route answers 404 before any domain read.
 */
@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiNotFoundResponse({ description: 'No alumnus is bound to this login' })
@Controller('alumni/me')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class AlumniSelfProfileController {
  constructor(private readonly self: AlumniSelfConsentService) {}

  @Put('contacts/:kind')
  @Throttle(ALUMNI_CONTACT_WRITE_LIMIT)
  @ApiOperation({ summary: 'Add a new version of one contact point' })
  @ApiOkResponse({ type: AlumniProfileConsentContactStateDto })
  putContact(
    @Param() params: AlumniProfileConsentContactKindParamDto,
    @Body() dto: AlumniProfileConsentContactDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.self.putContact(...who(req), params.kind, dto);
  }

  @Put('profile/fields/biography')
  @Throttle(ALUMNI_GRANT_WRITE_LIMIT)
  @ApiOperation({ summary: 'Set biography (bounded plain text)' })
  @ApiOkResponse({ type: AlumniProfileConsentFieldVersionDto })
  putBiography(
    @Body() dto: AlumniProfileConsentBiographyDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.self.putBiography(...who(req), dto);
  }

  @Put('profile/fields/achievements')
  @Throttle(ALUMNI_GRANT_WRITE_LIMIT)
  @ApiOperation({ summary: 'Set achievements (labelled unverified)' })
  @ApiOkResponse({ type: AlumniProfileConsentFieldVersionDto })
  putAchievements(
    @Body() dto: AlumniProfileConsentAchievementsDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.self.putAchievements(...who(req), dto);
  }

  @Put('profile/fields/external-link')
  @Throttle(ALUMNI_GRANT_WRITE_LIMIT)
  @ApiOperation({ summary: 'Set a validated external profile link' })
  @ApiOkResponse({ type: AlumniProfileConsentExternalLinkVersionDto })
  putExternalLink(
    @Body() dto: AlumniProfileConsentExternalLinkDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.self.putExternalLink(...who(req), dto);
  }
}
