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
  ApiCreatedResponse,
  ApiHeader,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { InstitutionRulesDraftPublicationDto } from './dto/institution-rules-authority-drafts.dto';
import { InstitutionRulesAuthorityPublicationDto } from './dto/institution-rules-authority-publication.dto';
import { InstitutionRulesAuthorityDraftsService } from './institution-rules-authority-drafts.service';
import {
  InstitutionRulesCapabilityGuard,
  RequireInstitutionRulesCapability,
} from './institution-rules-capability.guard';
import {
  InstitutionRulesRequest,
  requireIdempotencyKey,
  rulesContextOf,
} from './institution-rules-scope.helper';

/** J160-AUTHORITY-DATA AC2: the second person publishes. */
@ApiTags('Institution rules (TVET authorities)')
@ApiBearerAuth('supabase-jwt')
@Controller('tvet')
@UseGuards(SupabaseGuard, InstitutionRulesCapabilityGuard)
export class InstitutionRulesAuthorityPublicationsController {
  constructor(
    private readonly drafts: InstitutionRulesAuthorityDraftsService,
  ) {}

  @Post('regulator-authority-drafts/:draftId/publications')
  @RequireInstitutionRulesCapability('tvet.regulator_authority.version')
  @ApiOperation({ summary: 'Publish another person’s regulator draft' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse({ type: InstitutionRulesAuthorityPublicationDto })
  publishRegulator(
    @Req() req: InstitutionRulesRequest,
    @Param('draftId', new ParseUUIDPipe()) draftId: string,
    @Body() dto: InstitutionRulesDraftPublicationDto,
  ) {
    requireIdempotencyKey(req);
    return this.drafts.publish(
      rulesContextOf(req, dto.organization_id),
      'regulator_authority',
      draftId,
      dto.draft_digest,
    );
  }

  @Post('accreditor-vocabulary-drafts/:draftId/publications')
  @RequireInstitutionRulesCapability('tvet.accreditor_vocabulary.version')
  @ApiOperation({ summary: 'Publish another person’s vocabulary draft' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse({ type: InstitutionRulesAuthorityPublicationDto })
  publishVocabulary(
    @Req() req: InstitutionRulesRequest,
    @Param('draftId', new ParseUUIDPipe()) draftId: string,
    @Body() dto: InstitutionRulesDraftPublicationDto,
  ) {
    requireIdempotencyKey(req);
    return this.drafts.publish(
      rulesContextOf(req, dto.organization_id),
      'accreditor_vocabulary',
      draftId,
      dto.draft_digest,
    );
  }
}
