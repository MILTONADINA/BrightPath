import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import {
  COMM_ADMIN_ROLES,
  COMM_SENDER_ROLES,
  commTenantOrThrow,
} from './comm-admin.access';
import { CommunicationLocaleService } from './communication-locale.service';
import {
  ActivateLanguageDto,
  CreateLocaleTemplateDto,
  LanguageActivationResultDto,
  LocaleTemplateResultDto,
  RenderLocaleTemplateParamsDto,
  RenderedTemplateDto,
} from './dto/communication-locale.dto';

type LocaleRequest = Request & RoleScopedRequest;

/**
 * Localisation routes (features/feature-09 FR-005). Template text is recorded
 * only with a named reviewer; a language is enabled only when its critical and
 * recovery set is complete; rendering never guesses a missing translation.
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('communication/locales')
@UseGuards(SupabaseGuard, RolesGuard)
export class CommunicationLocaleController {
  constructor(private readonly service: CommunicationLocaleService) {}

  @Post('templates')
  @Roles(...COMM_ADMIN_ROLES)
  @ApiOperation({
    summary: 'Record a reviewed critical or recovery template text',
  })
  @ApiResponse({ status: 201, type: LocaleTemplateResultDto })
  recordTemplate(
    @Req() req: LocaleRequest,
    @Body() dto: CreateLocaleTemplateDto,
  ): Promise<LocaleTemplateResultDto> {
    return this.service.recordReviewedTemplate(
      commTenantOrThrow(req),
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Post('activations')
  @Roles(...COMM_ADMIN_ROLES)
  @ApiOperation({
    summary:
      'Enable a language once every critical and recovery template has reviewed text (idempotent by intent_id)',
  })
  @ApiResponse({ status: 201, type: LanguageActivationResultDto })
  activateLanguage(
    @Req() req: LocaleRequest,
    @Body() dto: ActivateLanguageDto,
  ): Promise<LanguageActivationResultDto> {
    return this.service.activateLanguage(
      commTenantOrThrow(req),
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Get(':languageCode/templates/:templateKey')
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({
    summary:
      'Render a template in a language; missing text returns the approved fallback, never a guess',
  })
  @ApiResponse({ status: 200, type: RenderedTemplateDto })
  renderTemplate(
    @Req() req: LocaleRequest,
    @Param() params: RenderLocaleTemplateParamsDto,
  ): Promise<RenderedTemplateDto> {
    return this.service.renderTemplate(
      commTenantOrThrow(req),
      params.languageCode,
      params.templateKey,
    );
  }
}
