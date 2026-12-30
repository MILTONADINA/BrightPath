import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { researchAuthorityContext } from './research-impersonation.helper';
import { RESEARCH_GOVERNANCE_CAPABILITY } from './research-governance-access.helper';
import { RESEARCH_GOVERNING_ROLES } from './university-research-governance-roles';
import { UniversityResearchDecisionVocabularyService } from './university-research-decision-vocabularies.service';
import {
  PublishDecisionVocabularyDto,
  DecisionVocabularyPage,
  DecisionVocabularyView,
  ResearchGovernanceListQueryDto,
} from './dto/university-research-governance.dto';

const CAPABILITY = RESEARCH_GOVERNANCE_CAPABILITY.DECISION_VOCABULARY;

/** Feature 77 FR-026: the programme decision vocabulary lifecycle. */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchDecisionVocabularyController {
  constructor(
    private readonly service: UniversityResearchDecisionVocabularyService,
  ) {}

  @Post('governance/decision-vocabularies')
  @Roles(...RESEARCH_GOVERNING_ROLES)
  @AdmitsSchoolGrant(CAPABILITY)
  @ApiOperation({ summary: 'Publish a programme decision vocabulary' })
  @ApiResponse({ status: 201, type: DecisionVocabularyView })
  @ApiResponse({
    status: 403,
    description: 'No stored grant or no second factor',
  })
  @ApiResponse({ status: 409, description: 'RESEARCH.INTENT.CONFLICT' })
  publish(
    @Body() dto: PublishDecisionVocabularyDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.publish(researchAuthorityContext(req), dto);
  }

  @Post('governance/decision-vocabularies/:id/end')
  @HttpCode(HttpStatus.OK)
  @Roles(...RESEARCH_GOVERNING_ROLES)
  @AdmitsSchoolGrant(CAPABILITY)
  @ApiOperation({ summary: 'End a programme decision vocabulary' })
  @ApiResponse({ status: 200, type: DecisionVocabularyView })
  @ApiResponse({
    status: 403,
    description: 'No stored grant or no second factor',
  })
  @ApiResponse({ status: 404, description: 'Record not found' })
  end(@Param('id', ParseUUIDPipe) id: string, @Req() req: RoleScopedRequest) {
    return this.service.end(researchAuthorityContext(req), id);
  }

  @Get('governance/decision-vocabularies')
  @Roles(...RESEARCH_GOVERNING_ROLES)
  @AdmitsSchoolGrant(CAPABILITY)
  @ApiOperation({
    summary: 'List the programme decision vocabularys of one school',
  })
  @ApiResponse({ status: 200, type: DecisionVocabularyPage })
  @ApiResponse({
    status: 403,
    description: 'No stored grant or no second factor',
  })
  list(
    @Query() query: ResearchGovernanceListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.list(researchAuthorityContext(req), query);
  }
}
