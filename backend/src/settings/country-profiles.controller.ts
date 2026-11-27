import { Body, Controller, Get, Headers, HttpCode, Param, ParseIntPipe, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth, ApiConflictResponse, ApiForbiddenResponse, ApiHeader, ApiNotFoundResponse, ApiOkResponse,
  ApiOperation, ApiServiceUnavailableResponse, ApiTags, ApiTooManyRequestsResponse, ApiUnauthorizedResponse, ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { requestActorId, requestTenantId } from '../common/request-identity';
import { DomainException, ErrorCode } from '../common/errors';
import { CountryProfilesService, type CountryProfileCaller } from './country-profiles.service';
import {
  CountryProfileContactValidationDto, CountryProfileLabelSetDto, CountryProfileNameValidationDto, CountryProfilePageDto,
  CountryProfilePageQueryDto, CountryProfileSelectDto, CountryProfileSelectionDto, CountryProfileSelectionResponseDto,
  CountryProfileUpdateLabelSetDto, CountryProfileUpsertDto, CountryProfileValidateContactDto, CountryProfileValidateNameDto,
  CountryProfileVersionDto,
} from './dto/country-profiles.dto';

const VALIDATE_LIMIT = { long: { limit: 60, ttl: 60_000 } };
const WRITE_LIMIT = { long: { limit: 10, ttl: 60_000 } };
const ORG_HEADER = { name: 'x-organization-id', required: false, description: 'Leaf school; required when the caller holds more than one.' };
const RELEASE_UNAVAILABLE = 'RELEASE.AUTHORITY.UNAVAILABLE (active release profile missing/unverifiable or control plane unavailable)';
const IDEMPOTENCY_HEADER = { name: 'Idempotency-Key', required: true, description: 'Shared IdempotencyInterceptor key.' };

function countryCode(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) {
    throw new DomainException(ErrorCode.COUNTRY_PROFILE_NOT_FOUND, 'Country profile not found.');
  }
  return code;
}

/**
 * Feature 11 routes. Authority is the capability (country-profiles.capabilities.ts,
 * deny-by-default), not a role label, so RolesGuard is bypassed with @SkipRoles
 * while SupabaseGuard still requires authentication. The global
 * ReleaseAdmissionGuard keeps every route disabled in production until LB-09.
 */
@ApiTags('Settings: Country Profiles')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthenticated' })
@ApiForbiddenResponse({ description: 'Missing capability (COUNTRY_PROFILE.CAPABILITY.REQUIRED)' })
@ApiTooManyRequestsResponse({ description: 'Rate limited' })
@Controller()
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class CountryProfilesController {
  constructor(private readonly service: CountryProfilesService) {}

  private caller(req: Request, organizationId?: string): CountryProfileCaller {
    return { tenantId: requestTenantId(req), actorId: requestActorId(req), requestedOrganizationId: organizationId };
  }

  @Get('settings/country-profiles')
  @ApiOperation({ summary: 'List country profile versions (EVIDENCED only unless platform operator)' })
  @ApiOkResponse({ type: CountryProfilePageDto })
  list(@Req() req: Request, @Query() query: CountryProfilePageQueryDto) {
    return this.service.list(requestActorId(req), query);
  }

  @Get('settings/country-profiles/:code/versions/:version')
  @ApiOperation({ summary: 'Read one country profile version' })
  @ApiOkResponse({ type: CountryProfileVersionDto })
  @ApiNotFoundResponse({ description: 'COUNTRY_PROFILE.VERSION.NOT_FOUND' })
  getVersion(@Req() req: Request, @Param('code') code: string, @Param('version', ParseIntPipe) version: number) {
    return this.service.getVersion(requestActorId(req), countryCode(code), version);
  }

  @Get('settings/country-profile')
  @ApiOperation({ summary: "Read the caller school's selected country profile" })
  @ApiHeader(ORG_HEADER)
  @ApiOkResponse({ type: CountryProfileSelectionResponseDto })
  @ApiNotFoundResponse({ description: 'COUNTRY_PROFILE.SCOPE.NOT_FOUND' })
  getSelection(@Req() req: Request, @Headers('x-organization-id') org?: string) {
    return this.service.getSelection(this.caller(req, org));
  }

  @Put('settings/country-profile')
  @Throttle(WRITE_LIMIT)
  @ApiOperation({ summary: 'Select the exact country profile version for the caller school' })
  @ApiHeader(ORG_HEADER)
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOkResponse({ type: CountryProfileSelectionDto })
  @ApiNotFoundResponse({ description: 'COUNTRY_PROFILE.VERSION.NOT_FOUND or foreign scope / RELEASE.OPERATION.DISABLED' })
  @ApiServiceUnavailableResponse({ description: RELEASE_UNAVAILABLE })
  @ApiConflictResponse({ description: 'COUNTRY_PROFILE.SELECTION.STALE_BASE / COUNTRY_PROFILE.INTENT.CONFLICT / IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' })
  @ApiUnprocessableEntityResponse({ description: 'COUNTRY_PROFILE.VERSION.NOT_EVIDENCED' })
  select(@Req() req: Request, @Body() dto: CountryProfileSelectDto, @Headers('x-organization-id') org?: string) {
    return this.service.select(this.caller(req, org), dto);
  }

  @Post('settings/locale/validate-contact')
  @HttpCode(200)
  @Throttle(VALIDATE_LIMIT)
  @ApiOperation({ summary: "Validate a phone or address against the selected profile's rule set" })
  @ApiHeader(ORG_HEADER)
  @ApiOkResponse({ type: CountryProfileContactValidationDto })
  @ApiNotFoundResponse({ description: 'COUNTRY_PROFILE.SELECTION.NOT_FOUND' })
  @ApiUnprocessableEntityResponse({ description: 'COUNTRY_PROFILE.VERSION.NOT_EVIDENCED / COUNTRY_PROFILE.RULESET.INVALID' })
  validateContact(@Req() req: Request, @Body() dto: CountryProfileValidateContactDto, @Headers('x-organization-id') org?: string) {
    return this.service.validateContact(this.caller(req, org), dto);
  }

  @Post('settings/locale/validate-name')
  @HttpCode(200)
  @Throttle(VALIDATE_LIMIT)
  @ApiOperation({ summary: 'Validate a full name without splitting, folding or normalizing it' })
  @ApiOkResponse({ type: CountryProfileNameValidationDto })
  validateName(@Req() req: Request, @Body() dto: CountryProfileValidateNameDto) {
    requestActorId(req);
    return this.service.validateName(dto);
  }

  @Put('settings/locale/labels')
  @Throttle(WRITE_LIMIT)
  @ApiOperation({ summary: 'Configure a purpose-bound label set for the caller school' })
  @ApiHeader(ORG_HEADER)
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOkResponse({ type: CountryProfileLabelSetDto })
  @ApiConflictResponse({ description: 'LOCALE.LABEL_SET.STALE_BASE / COUNTRY_PROFILE.INTENT.CONFLICT' })
  @ApiUnprocessableEntityResponse({ description: 'LOCALE.LABEL_SET.INVALID' })
  updateLabels(@Req() req: Request, @Body() dto: CountryProfileUpdateLabelSetDto, @Headers('x-organization-id') org?: string) {
    return this.service.updateLabels(this.caller(req, org), dto);
  }

  @Put('platform/country-profiles/:code')
  @Throttle(WRITE_LIMIT)
  @ApiOperation({ summary: 'Propose, publish or retire a catalogue version (platform operator only)' })
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOkResponse({ type: CountryProfileVersionDto })
  @ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED' })
  @ApiServiceUnavailableResponse({ description: RELEASE_UNAVAILABLE })
  @ApiConflictResponse({ description: 'COUNTRY_PROFILE.VERSION.IMMUTABLE / COUNTRY_PROFILE.INTENT.CONFLICT' })
  @ApiUnprocessableEntityResponse({ description: 'COUNTRY_PROFILE.VERSION.INVALID (includes ENABLED status)' })
  upsert(@Req() req: Request, @Param('code') code: string, @Body() dto: CountryProfileUpsertDto) {
    return this.service.upsertCatalogue(requestActorId(req), countryCode(code), dto);
  }
}
