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
import { UniversityResearchFamilyActivationService } from './university-research-family-activations.service';
import {
  ActivateResearchFamilyDto,
  ResearchFamilyActivationPage,
  ResearchFamilyActivationView,
  ResearchGovernanceListQueryDto,
} from './dto/university-research-governance.dto';

const CAPABILITY = RESEARCH_GOVERNANCE_CAPABILITY.FAMILY_ACTIVATION;

/** Feature 77 FR-028: the research family activation lifecycle. */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchFamilyActivationController {
  constructor(
    private readonly service: UniversityResearchFamilyActivationService,
  ) {}

  @Post('governance/family-activations')
  @Roles(...RESEARCH_GOVERNING_ROLES)
  @AdmitsSchoolGrant(CAPABILITY)
  @ApiOperation({ summary: 'Activate a research family activation' })
  @ApiResponse({ status: 201, type: ResearchFamilyActivationView })
  @ApiResponse({
    status: 403,
    description: 'No stored grant or no second factor',
  })
  @ApiResponse({ status: 409, description: 'RESEARCH.INTENT.CONFLICT' })
  activate(
    @Body() dto: ActivateResearchFamilyDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.activate(researchAuthorityContext(req), dto);
  }

  @Post('governance/family-activations/:id/revoke')
  @HttpCode(HttpStatus.OK)
  @Roles(...RESEARCH_GOVERNING_ROLES)
  @AdmitsSchoolGrant(CAPABILITY)
  @ApiOperation({ summary: 'Revoke a research family activation' })
  @ApiResponse({ status: 200, type: ResearchFamilyActivationView })
  @ApiResponse({
    status: 403,
    description: 'No stored grant or no second factor',
  })
  @ApiResponse({ status: 404, description: 'Record not found' })
  revoke(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.revoke(researchAuthorityContext(req), id);
  }

  @Get('governance/family-activations')
  @Roles(...RESEARCH_GOVERNING_ROLES)
  @AdmitsSchoolGrant(CAPABILITY)
  @ApiOperation({
    summary: 'List the research family activations of one school',
  })
  @ApiResponse({ status: 200, type: ResearchFamilyActivationPage })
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
