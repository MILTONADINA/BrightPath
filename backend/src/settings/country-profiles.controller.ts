import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { requestActorId, requestTenantId } from '../common/request-identity';
import {
  CountryProfilesService,
  type CountryProfileCaller,
} from './country-profiles.service';
import {
  CountryProfilePageQueryDto,
  CountryProfileSelectDto,
  CountryProfileUpdateLabelSetDto,
  CountryProfileUpsertDto,
  CountryProfileValidateContactDto,
  CountryProfileValidateNameDto,
} from './dto/country-profiles.dto';
import * as docs from './country-profiles.controller.docs';
import {
  countryCode,
  VALIDATE_LIMIT,
  WRITE_LIMIT,
} from './country-profiles-route.helper';

/**
 * Feature 11 routes. Authority is the capability (country-profiles.capabilities.ts,
 * deny-by-default), not a role label, so RolesGuard is bypassed with @SkipRoles
 * while SupabaseGuard still requires authentication. The global
 * ReleaseAdmissionGuard keeps every route disabled in production until LB-09.
 */
@docs.CountryProfilesControllerDocs()
@Controller()
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class CountryProfilesController {
  constructor(private readonly service: CountryProfilesService) {}

  private caller(req: Request, organizationId?: string): CountryProfileCaller {
    return {
      tenantId: requestTenantId(req),
      actorId: requestActorId(req),
      requestedOrganizationId: organizationId,
    };
  }

  @Get('settings/country-profiles')
  @docs.ApiListOk()
  list(@Req() req: Request, @Query() query: CountryProfilePageQueryDto) {
    return this.service.list(requestActorId(req), query);
  }

  @Get('settings/country-profiles/:code/versions/:version')
  @docs.ApiGetVersionOk()
  getVersion(
    @Req() req: Request,
    @Param('code') code: string,
    @Param('version', ParseIntPipe) version: number,
  ) {
    return this.service.getVersion(
      requestActorId(req),
      countryCode(code),
      version,
    );
  }

  @Get('settings/country-profile')
  @docs.ApiGetSelectionOk()
  getSelection(
    @Req() req: Request,
    @Headers('x-organization-id') org?: string,
  ) {
    return this.service.getSelection(this.caller(req, org));
  }

  @Put('settings/country-profile')
  @Throttle(WRITE_LIMIT)
  @docs.ApiSelectOk()
  select(
    @Req() req: Request,
    @Body() dto: CountryProfileSelectDto,
    @Headers('x-organization-id') org?: string,
  ) {
    return this.service.select(this.caller(req, org), dto);
  }

  @Post('settings/locale/validate-contact')
  @HttpCode(200)
  @Throttle(VALIDATE_LIMIT)
  @docs.ApiValidateContactOk()
  validateContact(
    @Req() req: Request,
    @Body() dto: CountryProfileValidateContactDto,
    @Headers('x-organization-id') org?: string,
  ) {
    return this.service.validateContact(this.caller(req, org), dto);
  }

  @Post('settings/locale/validate-name')
  @HttpCode(200)
  @Throttle(VALIDATE_LIMIT)
  @docs.ApiValidateNameOk()
  validateName(
    @Req() req: Request,
    @Body() dto: CountryProfileValidateNameDto,
  ) {
    requestActorId(req);
    return this.service.validateName(dto);
  }

  @Put('settings/locale/labels')
  @Throttle(WRITE_LIMIT)
  @docs.ApiUpdateLabelsOk()
  updateLabels(
    @Req() req: Request,
    @Body() dto: CountryProfileUpdateLabelSetDto,
    @Headers('x-organization-id') org?: string,
  ) {
    return this.service.updateLabels(this.caller(req, org), dto);
  }

  @Put('platform/country-profiles/:code')
  @Throttle(WRITE_LIMIT)
  @docs.ApiUpsertOk()
  upsert(
    @Req() req: Request,
    @Param('code') code: string,
    @Body() dto: CountryProfileUpsertDto,
  ) {
    return this.service.upsertCatalogue(
      requestActorId(req),
      countryCode(code),
      dto,
    );
  }
}
