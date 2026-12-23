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
import {
  QualificationCurrentFactView,
  QualificationFactQueryDto,
  QualificationFactView,
  QualificationFactWriteDto,
  QualificationParamsDto,
  QualificationProgrammeQueryDto,
  QualificationVersionParamsDto,
} from './dto/university-governance.dto';
import { ApiUniversityLifecycleSuccess } from './university-lifecycle.docs';
import { GOVERNANCE_ROUTE_ROLES } from './university-governance-roles';
import { lifecycleActor } from './university-lifecycle-http.helper';
import { ApproverPromptInterceptor } from './approver-prompt.interceptor';
import { qualificationFactView } from './university-governance-http.helper';

@ApiTags('University qualification evidence')
@ApiBearerAuth('supabase-jwt')
@Controller('university/governance/qualifications/:family/facts')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...GOVERNANCE_ROUTE_ROLES)
@UseInterceptors(ApproverPromptInterceptor)
export class UniversityQualificationFactsController {
  constructor(
    private readonly service: UniversityQualificationsService,
    private readonly reads: UniversityQualificationReadsService,
  ) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({
    summary: 'Append a declaration, decision, correction or revocation',
  })
  @ProjectResponseOnto(QualificationFactView)
  @ApiUniversityLifecycleSuccess('Recorded evidence', QualificationFactView)
  async record(
    @Param() params: QualificationParamsDto,
    @Body() dto: QualificationFactWriteDto,
    @Req() req: RoleScopedRequest,
  ) {
    const { organization_id, ...input } = dto;
    return qualificationFactView(
      await this.service.recordFact(lifecycleActor(req), organization_id, {
        ...input,
        family: params.family,
        supersedes_id: input.supersedes_id ?? null,
        related_person_id: input.related_person_id ?? null,
        declaration_id: input.declaration_id ?? null,
      }),
    );
  }
  @Get('current')
  @ApiOperation({ summary: 'Read current evidence; unknown is never clear' })
  @ProjectResponseOnto(QualificationCurrentFactView)
  @ApiTertiaryReadOk(QualificationCurrentFactView, 'Current evidence', 422)
  async current(
    @Param() params: QualificationParamsDto,
    @Query() dto: QualificationFactQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const { organization_id, ...selector } = dto;
    const found = await this.service.currentFact(
      lifecycleActor(req),
      organization_id,
      {
        ...selector,
        family: params.family,
        related_person_id: selector.related_person_id ?? null,
      },
    );
    return {
      state: found.state,
      code: found.code,
      fact: found.fact ? qualificationFactView(found.fact) : null,
    };
  }
  @Get('versions/:id')
  @ApiOperation({ summary: 'Read one exact immutable evidence record' })
  @ProjectResponseOnto(QualificationFactView)
  @ApiTertiaryReadOk(QualificationFactView, 'Exact evidence', 422)
  async version(
    @Param() params: QualificationVersionParamsDto,
    @Query() dto: QualificationProgrammeQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return qualificationFactView(
      await this.reads.factVersion(
        lifecycleActor(req),
        dto.organization_id,
        params.family,
        dto.programme_id,
        params.id,
      ),
    );
  }
}
