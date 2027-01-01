import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  InstitutionRulesCertificationDraftDto,
  InstitutionRulesDraftResponseDto,
  InstitutionRulesRegulatorDraftDto,
  InstitutionRulesVocabularyDraftDto,
} from './dto/institution-rules-drafts.dto';
import {
  InstitutionRulesCapabilityGuard,
  RequireInstitutionRulesCapability,
} from './institution-rules-capability.guard';
import { replayedWhileHeld } from './institution-rules-draft-replay.view';
import {
  actingContextOf,
  type DraftRequest,
} from './institution-rules-draft-request.helper';
import {
  certificationDraftInput,
  regulatorDraftInput,
  vocabularyDraftInput,
} from './institution-rules-drafts.inputs';
import { InstitutionRulesDraftsService } from './institution-rules-drafts.service';

const KEY = { name: 'Idempotency-Key', required: true };

/** J160: one person drafts a rule version. */
@ApiTags('Institution rules (TVET authorities)')
@ApiBearerAuth('supabase-jwt')
@Controller('tvet')
@UseGuards(SupabaseGuard, InstitutionRulesCapabilityGuard)
export class InstitutionRulesDraftsController {
  constructor(private readonly drafts: InstitutionRulesDraftsService) {}

  @Post('regulators/:id/authority-drafts')
  @RequireInstitutionRulesCapability('tvet.regulator_authority.version')
  @ReplayedThrough(replayedWhileHeld('tvet.regulator_authority.version'))
  @ApiOperation({ summary: 'Draft a regulator authority version' })
  @ApiHeader(KEY)
  @ProjectedResponse(InstitutionRulesDraftResponseDto, { created: true })
  draftRegulator(
    @Req() req: DraftRequest,
    @Param('id', new ParseUUIDPipe()) regulatorId: string,
    @Body() dto: InstitutionRulesRegulatorDraftDto,
  ) {
    return this.drafts.draft(
      actingContextOf(req, dto.organization_id),
      'regulator_authority',
      regulatorId,
      regulatorDraftInput(dto),
    );
  }

  @Post('accreditors/:id/vocabulary-drafts')
  @RequireInstitutionRulesCapability('tvet.accreditor_vocabulary.version')
  @ReplayedThrough(replayedWhileHeld('tvet.accreditor_vocabulary.version'))
  @ApiOperation({ summary: 'Draft an accreditor vocabulary version' })
  @ApiHeader(KEY)
  @ProjectedResponse(InstitutionRulesDraftResponseDto, { created: true })
  draftVocabulary(
    @Req() req: DraftRequest,
    @Param('id', new ParseUUIDPipe()) accreditorId: string,
    @Body() dto: InstitutionRulesVocabularyDraftDto,
  ) {
    return this.drafts.draft(
      actingContextOf(req, dto.organization_id),
      'accreditor_vocabulary',
      accreditorId,
      vocabularyDraftInput(dto),
    );
  }

  @Post('programmes/:id/certification-rule-drafts')
  @RequireInstitutionRulesCapability('tvet.certification_rule.version')
  @ReplayedThrough(replayedWhileHeld('tvet.certification_rule.version'))
  @ApiOperation({ summary: 'Draft a certification rule version' })
  @ApiHeader(KEY)
  @ProjectedResponse(InstitutionRulesDraftResponseDto, { created: true })
  draftCertification(
    @Req() req: DraftRequest,
    @Param('id', new ParseUUIDPipe()) programmeId: string,
    @Body() dto: InstitutionRulesCertificationDraftDto,
  ) {
    return this.drafts.draft(
      actingContextOf(req, dto.organization_id),
      'certification_rule',
      programmeId,
      certificationDraftInput(dto),
    );
  }
}
