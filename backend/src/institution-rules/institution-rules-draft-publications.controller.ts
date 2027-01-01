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
  InstitutionRulesDraftPublicationDto,
  InstitutionRulesDraftOutcomeDto,
} from './dto/institution-rules-drafts.dto';
import {
  InstitutionRulesCapabilityGuard,
  RequireInstitutionRulesCapability,
} from './institution-rules-capability.guard';
import { InstitutionRulesDraftDecisionsService } from './institution-rules-draft-decisions.service';
import { replayedWhileHeld } from './institution-rules-draft-replay.view';
import {
  actingContextOf,
  type DraftRequest,
} from './institution-rules-draft-request.helper';

const KEY = { name: 'Idempotency-Key', required: true };

/** J160: the second person publishes. */
@ApiTags('Institution rules (TVET authorities)')
@ApiBearerAuth('supabase-jwt')
@Controller('tvet')
@UseGuards(SupabaseGuard, InstitutionRulesCapabilityGuard)
export class InstitutionRulesDraftPublicationsController {
  constructor(
    private readonly decisions: InstitutionRulesDraftDecisionsService,
  ) {}

  @Post('regulator-authority-drafts/:draftId/publications')
  @RequireInstitutionRulesCapability('tvet.regulator_authority.version')
  @ReplayedThrough(replayedWhileHeld('tvet.regulator_authority.version'))
  @ApiOperation({
    summary: 'Publish another person’s regulator authority draft',
  })
  @ApiHeader(KEY)
  @ProjectedResponse(InstitutionRulesDraftOutcomeDto, { created: true })
  publishRegulator(
    @Req() req: DraftRequest,
    @Param('draftId', new ParseUUIDPipe()) draftId: string,
    @Body() dto: InstitutionRulesDraftPublicationDto,
  ) {
    return this.decisions.publish(
      actingContextOf(req, dto.organization_id),
      'regulator_authority',
      draftId,
      dto,
    );
  }

  @Post('accreditor-vocabulary-drafts/:draftId/publications')
  @RequireInstitutionRulesCapability('tvet.accreditor_vocabulary.version')
  @ReplayedThrough(replayedWhileHeld('tvet.accreditor_vocabulary.version'))
  @ApiOperation({
    summary: 'Publish another person’s accreditor vocabulary draft',
  })
  @ApiHeader(KEY)
  @ProjectedResponse(InstitutionRulesDraftOutcomeDto, { created: true })
  publishVocabulary(
    @Req() req: DraftRequest,
    @Param('draftId', new ParseUUIDPipe()) draftId: string,
    @Body() dto: InstitutionRulesDraftPublicationDto,
  ) {
    return this.decisions.publish(
      actingContextOf(req, dto.organization_id),
      'accreditor_vocabulary',
      draftId,
      dto,
    );
  }

  @Post('certification-rule-drafts/:draftId/publications')
  @RequireInstitutionRulesCapability('tvet.certification_rule.version')
  @ReplayedThrough(replayedWhileHeld('tvet.certification_rule.version'))
  @ApiOperation({
    summary: 'Publish another person’s certification rule draft',
  })
  @ApiHeader(KEY)
  @ProjectedResponse(InstitutionRulesDraftOutcomeDto, { created: true })
  publishCertification(
    @Req() req: DraftRequest,
    @Param('draftId', new ParseUUIDPipe()) draftId: string,
    @Body() dto: InstitutionRulesDraftPublicationDto,
  ) {
    return this.decisions.publish(
      actingContextOf(req, dto.organization_id),
      'certification_rule',
      draftId,
      dto,
    );
  }
}
