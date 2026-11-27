import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { InstitutionRulesListQueryDto } from './dto/institution-rules-common.dto';
import {
  InstitutionRulesRegulatorVersionDto,
  InstitutionRulesVocabularyVersionDto,
} from './dto/institution-rules-tvet.dto';
import {
  InstitutionRulesRegulatorPageDto,
  InstitutionRulesRegulatorVersionResponseDto,
  InstitutionRulesVocabularyPageDto,
  InstitutionRulesVocabularyVersionResponseDto,
} from './dto/institution-rules-responses.dto';
import {
  InstitutionRulesCapabilityGuard,
  RequireInstitutionRulesCapability,
} from './institution-rules-capability.guard';
import { InstitutionRulesRegulatorService } from './institution-rules-regulator.service';
import {
  InstitutionRulesRequest,
  requireIdempotencyKey,
  rulesContextOf,
} from './institution-rules-scope.helper';
import { InstitutionRulesVocabularyService } from './institution-rules-vocabulary.service';

/** Feature 62 FR-006 accreditor vocabularies and FR-007 regulator authority versions. */
@ApiTags('Institution rules (TVET authorities)')
@ApiForbiddenResponse({ description: 'INSTITUTION.RULES_CAPABILITY.REQUIRED' })
@ApiNotFoundResponse({ description: 'Leaf, accreditor or programme not in scope' })
@ApiBearerAuth('supabase-jwt')
@Controller('tvet')
@UseGuards(SupabaseGuard, InstitutionRulesCapabilityGuard)
export class InstitutionRulesAccreditorsController {
  constructor(
    private readonly vocabularies: InstitutionRulesVocabularyService,
    private readonly regulators: InstitutionRulesRegulatorService,
  ) {}

  @Post('accreditors/:id/vocabulary-versions')
  @RequireInstitutionRulesCapability('tvet.accreditor_vocabulary.version')
  @ApiOperation({ summary: 'Append an immutable competency vocabulary version for one accreditor' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Stable accreditor id' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse({ type: InstitutionRulesVocabularyVersionResponseDto })
  @ApiConflictResponse({ description: 'INSTITUTION.RULE_VERSION.CONFLICT or INSTITUTION.RULE_INTENT.CONFLICT' })
  @ApiUnprocessableEntityResponse({ description: 'INSTITUTION.RULE.INVALID' })
  appendVocabulary(
    @Req() req: InstitutionRulesRequest,
    @Param('id', new ParseUUIDPipe()) accreditorId: string,
    @Body() dto: InstitutionRulesVocabularyVersionDto,
  ): Promise<InstitutionRulesVocabularyVersionResponseDto> {
    requireIdempotencyKey(req);
    return this.vocabularies.appendVersion(
      rulesContextOf(req, dto.organization_id),
      accreditorId,
      dto,
    );
  }

  @Get('accreditors/:id/vocabulary-versions')
  @RequireInstitutionRulesCapability('tvet.accreditor_vocabulary.read')
  @ApiOperation({ summary: 'Vocabulary version history of one accreditor (keyset, limit <= 100)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: InstitutionRulesVocabularyPageDto })
  listVocabulary(
    @Req() req: InstitutionRulesRequest,
    @Param('id', new ParseUUIDPipe()) accreditorId: string,
    @Query() query: InstitutionRulesListQueryDto,
  ): Promise<InstitutionRulesVocabularyPageDto> {
    return this.vocabularies.listForAccreditor(
      rulesContextOf(req, query.organization_id),
      accreditorId,
      query,
    );
  }

  @Get('accreditor-vocabulary-versions')
  @RequireInstitutionRulesCapability('tvet.accreditor_vocabulary.read')
  @ApiOperation({ summary: 'All vocabulary versions at the leaf, for the selector; nothing is pre-selected' })
  @ApiOkResponse({ type: InstitutionRulesVocabularyPageDto })
  listAllVocabulary(
    @Req() req: InstitutionRulesRequest,
    @Query() query: InstitutionRulesListQueryDto,
  ): Promise<InstitutionRulesVocabularyPageDto> {
    return this.vocabularies.listAll(rulesContextOf(req, query.organization_id), query);
  }

  @Post('regulators/:id/authority-versions')
  @RequireInstitutionRulesCapability('tvet.regulator_authority.version')
  @ApiOperation({ summary: 'Append a reviewed regulator authority version (none is seeded or defaulted)' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Stable regulator id' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse({ type: InstitutionRulesRegulatorVersionResponseDto })
  @ApiConflictResponse({ description: 'INSTITUTION.RULE_VERSION.CONFLICT or INSTITUTION.RULE_INTENT.CONFLICT' })
  appendRegulator(
    @Req() req: InstitutionRulesRequest,
    @Param('id', new ParseUUIDPipe()) regulatorId: string,
    @Body() dto: InstitutionRulesRegulatorVersionDto,
  ): Promise<InstitutionRulesRegulatorVersionResponseDto> {
    requireIdempotencyKey(req);
    return this.regulators.appendVersion(
      rulesContextOf(req, dto.organization_id),
      regulatorId,
      dto,
    );
  }

  @Get('regulator-authority-versions')
  @RequireInstitutionRulesCapability('tvet.regulator_authority.read')
  @ApiOperation({ summary: 'All regulator authority versions at the leaf, for the selector; no default' })
  @ApiOkResponse({ type: InstitutionRulesRegulatorPageDto })
  listRegulators(
    @Req() req: InstitutionRulesRequest,
    @Query() query: InstitutionRulesListQueryDto,
  ): Promise<InstitutionRulesRegulatorPageDto> {
    return this.regulators.listAll(rulesContextOf(req, query.organization_id), query);
  }
}
