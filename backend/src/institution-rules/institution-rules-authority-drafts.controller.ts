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
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  InstitutionRulesAuthorityDraftPageDto,
  InstitutionRulesAuthorityDraftResponseDto,
  InstitutionRulesRegulatorDraftDto,
  InstitutionRulesVocabularyDraftDto,
} from './dto/institution-rules-authority-drafts.dto';
import { InstitutionRulesListQueryDto } from './dto/institution-rules-common.dto';
import {
  regulatorDraftInput,
  vocabularyDraftInput,
} from './institution-rules-authority-drafts.families';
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

/** J160-AUTHORITY-DATA: two-person regulator and accreditor versions. */
@ApiTags('Institution rules (TVET authorities)')
@ApiBearerAuth('supabase-jwt')
@Controller('tvet')
@UseGuards(SupabaseGuard, InstitutionRulesCapabilityGuard)
export class InstitutionRulesAuthorityDraftsController {
  constructor(
    private readonly drafts: InstitutionRulesAuthorityDraftsService,
  ) {}

  @Post('regulators/:id/authority-drafts')
  @RequireInstitutionRulesCapability('tvet.regulator_authority.version')
  @ApiOperation({ summary: 'Draft a regulator authority version' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse({ type: InstitutionRulesAuthorityDraftResponseDto })
  draftRegulator(
    @Req() req: InstitutionRulesRequest,
    @Param('id', new ParseUUIDPipe()) regulatorId: string,
    @Body() dto: InstitutionRulesRegulatorDraftDto,
  ) {
    requireIdempotencyKey(req);
    return this.drafts.draft(
      rulesContextOf(req, dto.organization_id),
      'regulator_authority',
      regulatorId,
      regulatorDraftInput(dto),
    );
  }

  @Post('accreditors/:id/vocabulary-drafts')
  @RequireInstitutionRulesCapability('tvet.accreditor_vocabulary.version')
  @ApiOperation({ summary: 'Draft an accreditor vocabulary version' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse({ type: InstitutionRulesAuthorityDraftResponseDto })
  draftVocabulary(
    @Req() req: InstitutionRulesRequest,
    @Param('id', new ParseUUIDPipe()) accreditorId: string,
    @Body() dto: InstitutionRulesVocabularyDraftDto,
  ) {
    requireIdempotencyKey(req);
    return this.drafts.draft(
      rulesContextOf(req, dto.organization_id),
      'accreditor_vocabulary',
      accreditorId,
      vocabularyDraftInput(dto),
    );
  }

  @Get('regulator-authority-drafts')
  @RequireInstitutionRulesCapability('tvet.regulator_authority.read')
  @ApiOperation({ summary: 'Regulator authority drafts awaiting publication' })
  @ApiOkResponse({ type: InstitutionRulesAuthorityDraftPageDto })
  regulatorDrafts(
    @Req() req: InstitutionRulesRequest,
    @Query() query: InstitutionRulesListQueryDto,
  ) {
    return this.drafts.pending(
      rulesContextOf(req, query.organization_id),
      'regulator_authority',
      query,
    );
  }

  @Get('accreditor-vocabulary-drafts')
  @RequireInstitutionRulesCapability('tvet.accreditor_vocabulary.read')
  @ApiOperation({
    summary: 'Accreditor vocabulary drafts awaiting publication',
  })
  @ApiOkResponse({ type: InstitutionRulesAuthorityDraftPageDto })
  vocabularyDrafts(
    @Req() req: InstitutionRulesRequest,
    @Query() query: InstitutionRulesListQueryDto,
  ) {
    return this.drafts.pending(
      rulesContextOf(req, query.organization_id),
      'accreditor_vocabulary',
      query,
    );
  }
}
