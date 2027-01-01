import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { InstitutionRulesListQueryDto } from './dto/institution-rules-common.dto';
import {
  InstitutionRulesDraftPageDto,
  InstitutionRulesProgrammeChoicePageDto,
} from './dto/institution-rules-drafts.dto';
import {
  InstitutionRulesCapabilityGuard,
  RequireInstitutionRulesCapability,
} from './institution-rules-capability.guard';
import {
  InstitutionRulesRequest,
  rulesContextOf,
} from './institution-rules-scope.helper';
import { InstitutionRulesDraftsService } from './institution-rules-drafts.service';

/** J160: what the second person reads before a decision. */
@ApiTags('Institution rules (TVET authorities)')
@ApiBearerAuth('supabase-jwt')
@Controller('tvet')
@UseGuards(SupabaseGuard, InstitutionRulesCapabilityGuard)
export class InstitutionRulesDraftListsController {
  constructor(private readonly drafts: InstitutionRulesDraftsService) {}

  @Get('regulator-authority-drafts')
  @RequireInstitutionRulesCapability('tvet.regulator_authority.read')
  @ApiOperation({ summary: 'Undecided regulator authority drafts' })
  @ProjectedResponse(InstitutionRulesDraftPageDto)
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
  @ApiOperation({ summary: 'Undecided accreditor vocabulary drafts' })
  @ProjectedResponse(InstitutionRulesDraftPageDto)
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

  @Get('certification-rule-drafts')
  @RequireInstitutionRulesCapability('tvet.certification_rule.read')
  @ApiOperation({ summary: 'Undecided certification rule drafts' })
  @ProjectedResponse(InstitutionRulesDraftPageDto)
  certificationDrafts(
    @Req() req: InstitutionRulesRequest,
    @Query() query: InstitutionRulesListQueryDto,
  ) {
    return this.drafts.pending(
      rulesContextOf(req, query.organization_id),
      'certification_rule',
      query,
    );
  }

  @Get('certification-rule-programmes')
  @RequireInstitutionRulesCapability('tvet.certification_rule.read')
  @ApiOperation({
    summary: 'Programmes a certification rule can be drafted for',
  })
  @ProjectedResponse(InstitutionRulesProgrammeChoicePageDto)
  programmes(
    @Req() req: InstitutionRulesRequest,
    @Query() query: InstitutionRulesListQueryDto,
  ) {
    return this.drafts.programmes(
      rulesContextOf(req, query.organization_id),
      query,
    );
  }
}
