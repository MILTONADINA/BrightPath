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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ProjectedResponse } from '../common/validation/response-projection';
import { ALUMNI_OUTCOMES_CAPABILITIES as CAP } from '../common/capabilities/alumni-outcomes.capabilities';
import {
  AlumniOutcomesActivationGuard,
  AlumniOutcomesOperation,
} from './alumni-outcomes-activation.guard';
import { resolveAlumniOutcomesContext } from './alumni-outcomes-scope.helper';
import { GovernedAlumniEvidenceService } from './governed-evidence/governed-alumni-evidence.service';
import {
  AlumniEvidenceInForceView,
  AlumniEvidenceListQueryDto,
  AlumniEvidencePublishedView,
  AlumniEvidenceSubmittedView,
  AlumniEvidencePendingPageView,
  AlumniEvidencePendingQueryDto,
  AlumniEvidenceSchoolDto,
  AlumniEvidenceSubmitDto,
  AlumniEvidenceVersionPageView,
} from './dto/alumni-outcomes-evidence.dto';
import { SubjectKeyPipe } from './dto/subject-key.pipe';

const ROW = 'BP-BLUEPRINT-0728-001';
const FAMILY = 'GEOGRAPHY';

/**
 * J178: geography projection evidence. Submit (creator), publish (a different school-named approver),
 * and read. A correction is a newer receipt that supersedes the one in force; a
 * version ends when it expires. PROVISIONAL: submit and publish use the metric
 * activation capability, which nobody holds yet.
 */
@ApiTags('Alumni Outcomes')
@ApiBearerAuth('supabase-jwt')
@Controller('alumni/outcomes/evidence/geography')
@UseGuards(SupabaseGuard, RolesGuard, AlumniOutcomesActivationGuard)
export class AlumniGeographyEvidenceController {
  constructor(private readonly evidence: GovernedAlumniEvidenceService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.METRIC_ACTIVATE })
  @ApiOperation({ summary: 'Submit a verified receipt for review' })
  @ProjectedResponse(AlumniEvidenceSubmittedView, { created: true })
  submit(@Body() dto: AlumniEvidenceSubmitDto, @Req() req: RoleScopedRequest) {
    const ctx = resolveAlumniOutcomesContext(req, dto.organization_id);
    return this.evidence.submit(ctx, FAMILY, dto.receipt_id);
  }

  @Post(':id/publish')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.METRIC_ACTIVATE })
  @ApiOperation({ summary: 'A different named approver publishes it' })
  @ProjectedResponse(AlumniEvidencePublishedView, { created: true })
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AlumniEvidenceSchoolDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = resolveAlumniOutcomesContext(req, dto.organization_id);
    return this.evidence.publish(ctx, FAMILY, id);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.GEOGRAPHY_READ })
  @ApiOperation({ summary: 'Versions in force (keyset, <=100)' })
  @ProjectedResponse(AlumniEvidenceVersionPageView)
  list(
    @Query() query: AlumniEvidenceListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = resolveAlumniOutcomesContext(req, query.organization_id);
    return this.evidence.pageInForce(ctx, FAMILY, query);
  }

  @Get('pending/submissions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.METRIC_ACTIVATE })
  @ApiOperation({ summary: 'Submissions waiting to be published' })
  @ProjectedResponse(AlumniEvidencePendingPageView)
  pending(
    @Query() query: AlumniEvidencePendingQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = resolveAlumniOutcomesContext(req, query.organization_id);
    return this.evidence.pendingSubmissions(ctx, FAMILY, query);
  }

  @Get(':subjectKey')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.GEOGRAPHY_READ })
  @ApiOperation({ summary: 'The version in force for one subject' })
  @ProjectedResponse(AlumniEvidenceInForceView)
  read(
    @Param('subjectKey', SubjectKeyPipe) subjectKey: string,
    @Query() query: AlumniEvidenceSchoolDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = resolveAlumniOutcomesContext(req, query.organization_id);
    return this.evidence.readInForce(ctx, FAMILY, subjectKey);
  }
}
