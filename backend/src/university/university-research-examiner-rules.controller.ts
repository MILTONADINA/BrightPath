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
import { UniversityResearchExaminerRuleService } from './university-research-examiner-rules.service';
import {
  PublishExaminerRuleDto,
  ExaminerRulePage,
  ExaminerRuleView,
  ResearchGovernanceListQueryDto,
} from './dto/university-research-governance.dto';

const CAPABILITY = RESEARCH_GOVERNANCE_CAPABILITY.EXAMINER_RULE;

/** Feature 77 FR-027: the programme examiner rule lifecycle. */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchExaminerRuleController {
  constructor(
    private readonly service: UniversityResearchExaminerRuleService,
  ) {}

  @Post('governance/examiner-rules')
  @Roles(...RESEARCH_GOVERNING_ROLES)
  @AdmitsSchoolGrant(CAPABILITY)
  @ApiOperation({ summary: 'Publish a programme examiner rule' })
  @ApiResponse({ status: 201, type: ExaminerRuleView })
  @ApiResponse({
    status: 403,
    description: 'No stored grant or no second factor',
  })
  @ApiResponse({ status: 409, description: 'RESEARCH.INTENT.CONFLICT' })
  publish(@Body() dto: PublishExaminerRuleDto, @Req() req: RoleScopedRequest) {
    return this.service.publish(researchAuthorityContext(req), dto);
  }

  @Post('governance/examiner-rules/:id/end')
  @HttpCode(HttpStatus.OK)
  @Roles(...RESEARCH_GOVERNING_ROLES)
  @AdmitsSchoolGrant(CAPABILITY)
  @ApiOperation({ summary: 'End a programme examiner rule' })
  @ApiResponse({ status: 200, type: ExaminerRuleView })
  @ApiResponse({
    status: 403,
    description: 'No stored grant or no second factor',
  })
  @ApiResponse({ status: 404, description: 'Record not found' })
  end(@Param('id', ParseUUIDPipe) id: string, @Req() req: RoleScopedRequest) {
    return this.service.end(researchAuthorityContext(req), id);
  }

  @Get('governance/examiner-rules')
  @Roles(...RESEARCH_GOVERNING_ROLES)
  @AdmitsSchoolGrant(CAPABILITY)
  @ApiOperation({ summary: 'List the programme examiner rules of one school' })
  @ApiResponse({ status: 200, type: ExaminerRulePage })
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
