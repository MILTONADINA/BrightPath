import { ProjectResponseOnto } from '../common/validation/response-projection';
import { ApiTertiaryReadOk } from './university-tertiary-http.helper';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { UniversityQualificationsService } from './qualifications/university-qualifications.service';
import { UniversityQualificationReadsService } from './qualifications/university-qualification-reads.service';
import { UniversityQualificationDraftsService } from './qualifications/university-qualification-drafts.service';
import {
  QualificationParamsDto,
  QualificationPolicyPublishDto,
  QualificationPolicyView,
  QualificationPolicyWriteDto,
  QualificationProgrammeQueryDto,
  QualificationVersionParamsDto,
} from './dto/university-governance.dto';
import { ApiUniversityLifecycleSuccess } from './university-lifecycle.docs';
import { GOVERNANCE_ROUTE_ROLES } from './university-governance-roles';
import { lifecycleActor } from './university-lifecycle-http.helper';
import { ApproverPromptInterceptor } from './approver-prompt.interceptor';
import { qualificationPolicyView } from './university-governance-http.helper';

@ApiTags('University qualification policies')
@ApiBearerAuth('supabase-jwt')
@Controller('university/governance/qualifications/:family/policies')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...GOVERNANCE_ROUTE_ROLES)
@UseInterceptors(ApproverPromptInterceptor)
export class UniversityQualificationPoliciesController {
  constructor(
    private readonly service: UniversityQualificationsService,
    private readonly reads: UniversityQualificationReadsService,
    private readonly drafts: UniversityQualificationDraftsService,
  ) {}

  @Post('drafts')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Draft a qualification code list for another approver to publish',
  })
  @ProjectResponseOnto(QualificationPolicyView)
  @ApiUniversityLifecycleSuccess('Drafted policy', QualificationPolicyView)
  async draft(
    @Param() params: QualificationParamsDto,
    @Body() dto: QualificationPolicyWriteDto,
    @Req() req: RoleScopedRequest,
  ) {
    const { organization_id, ...input } = dto;
    return qualificationPolicyView(
      await this.drafts.draftPolicy(lifecycleActor(req), organization_id, {
        ...input,
        family: params.family,
        supersedes_id: input.supersedes_id ?? null,
      }),
    );
  }

  @Post()
  @HttpCode(200)
  @ApiOperation({
    summary: 'Publish the immutable code list another approver drafted',
  })
  @ProjectResponseOnto(QualificationPolicyView)
  @ApiUniversityLifecycleSuccess('Published policy', QualificationPolicyView)
  async publish(
    @Param() params: QualificationParamsDto,
    @Body() dto: QualificationPolicyPublishDto,
    @Req() req: RoleScopedRequest,
  ) {
    const { organization_id, ...input } = dto;
    return qualificationPolicyView(
      await this.service.publishPolicy(lifecycleActor(req), organization_id, {
        ...input,
        family: params.family,
        supersedes_id: input.supersedes_id ?? null,
      }),
    );
  }
  @Get('current')
  @ApiOperation({ summary: 'Read the policy for a new evaluation' })
  @ProjectResponseOnto(QualificationPolicyView)
  @ApiTertiaryReadOk(QualificationPolicyView, 'Current policy', 422)
  async current(
    @Param() params: QualificationParamsDto,
    @Query() dto: QualificationProgrammeQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return qualificationPolicyView(
      await this.reads.currentPolicy(
        lifecycleActor(req),
        dto.organization_id,
        params.family,
        dto.programme_id,
      ),
    );
  }
  @Get('versions/:id')
  @ApiOperation({ summary: 'Read one exact immutable policy version' })
  @ProjectResponseOnto(QualificationPolicyView)
  @ApiTertiaryReadOk(QualificationPolicyView, 'Exact policy', 422)
  async version(
    @Param() params: QualificationVersionParamsDto,
    @Query() dto: QualificationProgrammeQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return qualificationPolicyView(
      await this.reads.policyVersion(
        lifecycleActor(req),
        dto.organization_id,
        params.family,
        dto.programme_id,
        params.id,
      ),
    );
  }
}
