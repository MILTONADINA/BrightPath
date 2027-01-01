import { Controller, Get, Param, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import { researchAuthorityContext } from './research-impersonation.helper';
import { ApiTertiaryReadOk } from './university-tertiary-http.helper';
import { ExaminationPoliciesService } from './examination-policies/examination-policies.service';
import { ExaminationPolicyReadsService } from './examination-policies/policy-reads.service';
import {
  ResearchPolicyDraftListQueryDto,
  ResearchPolicyDraftListView,
  ResearchPolicyParamsDto,
  ResearchPolicyQueryDto,
  ResearchPolicyVersionParamsDto,
  ResearchProgrammeListQueryDto,
  ResearchProgrammeListView,
  UniversityLifecycleView,
} from './dto/university-research-lifecycle.dto';
import { PrismaService } from '../prisma/prisma.service';
import { assertActingPolicySchool } from './examination-policies/policy-live-authority.helper';
import { researchPolicyView } from './university-research-lifecycle-views.helper';

const READ = 'university.research_policy.read';

/** Feature 77 FR-030: the stored school read grant is the only door. */
@ApiTags('University research policy lifecycles')
@ApiBearerAuth('supabase-jwt')
@Controller('university/governance/research-policies')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchPolicyReadsController {
  constructor(
    private readonly service: ExaminationPoliciesService,
    private readonly reads: ExaminationPolicyReadsService,
    private readonly prisma: PrismaService,
  ) {}

  private async acting(req: RoleScopedRequest, organizationId: string) {
    const context = researchAuthorityContext(req);
    await assertActingPolicySchool(this.prisma, req, organizationId);
    return context;
  }

  @AdmitsSchoolGrant(READ)
  @Get('programmes')
  @ApiOperation({ summary: 'List the programmes of one school' })
  @ProjectResponseOnto(ResearchProgrammeListView)
  @ApiTertiaryReadOk(ResearchProgrammeListView, 'Programmes of the school')
  async programmes(
    @Query() dto: ResearchProgrammeListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reads.programmes(
      await this.acting(req, dto.organization_id),
      dto.organization_id,
      dto.cursor,
      dto.limit,
    );
  }

  @AdmitsSchoolGrant(READ)
  @Get(':family/drafts')
  @ApiOperation({ summary: 'List the drafts of one programme and family' })
  @ProjectResponseOnto(ResearchPolicyDraftListView)
  @ApiTertiaryReadOk(ResearchPolicyDraftListView, 'Drafts, newest first')
  async drafts(
    @Param() params: ResearchPolicyParamsDto,
    @Query() dto: ResearchPolicyDraftListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reads.drafts(await this.acting(req, dto.organization_id), {
      organizationId: dto.organization_id,
      programmeId: dto.programme_id,
      family: params.family,
      beforeRevision: dto.before_revision,
      limit: dto.limit,
    });
  }

  @AdmitsSchoolGrant(READ)
  @Get(':family/current')
  @ApiOperation({
    summary: 'Read the current institution publication for a new evaluation',
  })
  @ProjectResponseOnto(UniversityLifecycleView)
  @ApiTertiaryReadOk(UniversityLifecycleView, 'Current published policy', 422)
  async current(
    @Param() params: ResearchPolicyParamsDto,
    @Query() dto: ResearchPolicyQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return researchPolicyView(
      await this.service.current(
        await this.acting(req, dto.organization_id),
        dto.organization_id,
        dto.programme_id,
        params.family,
      ),
    );
  }

  @AdmitsSchoolGrant(READ)
  @Get(':family/versions/:id')
  @ApiOperation({
    summary: 'Read an exact immutable research policy publication',
  })
  @ProjectResponseOnto(UniversityLifecycleView)
  @ApiTertiaryReadOk(UniversityLifecycleView, 'Exact published policy', 422)
  async version(
    @Param() params: ResearchPolicyVersionParamsDto,
    @Query() dto: ResearchPolicyQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return researchPolicyView(
      await this.service.bound(
        await this.acting(req, dto.organization_id),
        dto.organization_id,
        dto.programme_id,
        params.family,
        params.id,
      ),
    );
  }
}
