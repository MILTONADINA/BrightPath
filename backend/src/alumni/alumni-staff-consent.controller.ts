import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  AlumniStaffConsentService,
  staffActorFromRequest as actor,
} from './alumni-staff-consent.service';
import {
  ALUMNI_STAFF_DIRECTORY_TRANSITIONS,
  AlumniProfileConsentAchievementsDto,
  AlumniProfileConsentAwardLinkDto,
  AlumniProfileConsentAwardLinkResponseDto,
  AlumniProfileConsentAwardProjectionDto,
  AlumniProfileConsentBiographyDto,
  AlumniProfileConsentDirectoryTransitionResponseDto,
  AlumniProfileConsentFieldVersionDto,
  AlumniProfileConsentGrantStatesDto,
  AlumniProfileConsentHistoryDto,
  AlumniProfileConsentStaffTransitionParamDto,
  AlumniProfileConsentTransitionDto,
} from './dto/alumni-profile-consent.dto';

/**
 * BPB-ALUMNI-PROFILE-CONSENT staff routes. Role gate first, then a named
 * capability (deny-by-default, OWNER-GRANT-001) and tenant plus leaf scope.
 * No route changes an alumnus's grant. Mutations carry `intent_id` plus the
 * shared `Idempotency-Key` header.
 */
@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiNotFoundResponse({ description: 'Alumni not found in scope' })
@ApiParam({ name: 'id', type: 'string', format: 'uuid' })
@Controller('alumni/:id')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class AlumniStaffConsentController {
  constructor(private readonly staff: AlumniStaffConsentService) {}

  @Get('grant-states')
  @ApiOperation({ summary: 'Grant and directory states (no values)' })
  @ApiOkResponse({ type: AlumniProfileConsentGrantStatesDto })
  grantStates(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.staff.grantStates(actor(req), id);
  }

  @Get('history')
  @ApiOperation({ summary: 'Attributable, separately versioned history' })
  @ApiOkResponse({ type: AlumniProfileConsentHistoryDto })
  history(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.staff.history(actor(req), id);
  }

  @Get('awards')
  @ApiOperation({ summary: 'Award associations projected from authority' })
  @ApiOkResponse({ type: [AlumniProfileConsentAwardProjectionDto] })
  awards(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.staff.awards(actor(req), id);
  }

  @Post('awards')
  @ApiOperation({ summary: 'Link an exact immutable award version' })
  @ApiCreatedResponse({ type: AlumniProfileConsentAwardLinkResponseDto })
  linkAward(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AlumniProfileConsentAwardLinkDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.staff.linkAward(actor(req), id, dto);
  }

  @Post('directory/:transition')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { ttl: 60000, limit: 30 } })
  @ApiOperation({
    summary: 'Mark eligible, suspend or correct (never publishes)',
  })
  @ApiParam({
    name: 'transition',
    enum: Object.keys(ALUMNI_STAFF_DIRECTORY_TRANSITIONS),
  })
  @ApiOkResponse({ type: AlumniProfileConsentDirectoryTransitionResponseDto })
  transition(
    @Param() params: AlumniProfileConsentStaffTransitionParamDto,
    @Body() dto: AlumniProfileConsentTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const to = ALUMNI_STAFF_DIRECTORY_TRANSITIONS[params.transition];
    return this.staff.transition(actor(req), params.id, to, dto);
  }

  @Put('free-text/biography')
  @ApiOperation({ summary: 'Record a staff correction of the biography' })
  @ApiOkResponse({ type: AlumniProfileConsentFieldVersionDto })
  correctBiography(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AlumniProfileConsentBiographyDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.staff.correctBiography(actor(req), id, dto);
  }

  @Put('free-text/achievements')
  @ApiOperation({ summary: 'Record a staff correction of achievements' })
  @ApiOkResponse({ type: AlumniProfileConsentFieldVersionDto })
  correctAchievements(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AlumniProfileConsentAchievementsDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.staff.correctAchievements(actor(req), id, dto);
  }
}
