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
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ALUMNI_OUTCOMES_CAPABILITIES as CAP } from '../common/capabilities/alumni-outcomes.capabilities';
import {
  AlumniOutcomesActivationGuard,
  AlumniOutcomesOperation,
} from './alumni-outcomes-activation.guard';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { EvidenceSubjectKeyPipe } from './evidence-subject-key.pipe';
import { resolveAlumniOutcomesContext } from './alumni-outcomes-scope.helper';
import { GovernedAlumniEvidenceService } from './governed-evidence/governed-alumni-evidence.service';
import {
  AlumniEvidenceListQueryDto,
  AlumniEvidencePageView,
  AlumniEvidencePublishedView,
  AlumniEvidenceSubmittedView,
  AlumniEvidenceVersionView,
  AlumniEvidenceSchoolDto,
  AlumniEvidenceSubmitDto,
} from './dto/alumni-outcomes-evidence.dto';

/** BM-242 EV-1: the named grant that reads evidence. */
const EVIDENCE_READ = 'alumni.outcome_evidence.read';
const ROW = 'BP-BLUEPRINT-0728-001';
const FAMILY = 'GEOGRAPHY';

/**
 * J178: geography projection evidence. Submit (creator), publish (a different school-named approver),
 * and read (a named school grant). A correction is a newer receipt that supersedes the one in force; a
 * version ends when it expires. PROVISIONAL: submit and publish use the metric
 * activation capability, which nobody holds yet.
 */
@ApiTags('Alumni Outcomes')
@ApiBearerAuth('supabase-jwt')
@Controller('alumni/outcomes/evidence/geography')
@UseGuards(SupabaseGuard)
export class AlumniGeographyEvidenceController {
  constructor(private readonly evidence: GovernedAlumniEvidenceService) {}

  @Post()
  @UseGuards(RolesGuard, AlumniOutcomesActivationGuard)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.METRIC_ACTIVATE })
  @ApiOperation({ summary: 'Submit a verified receipt for review' })
  @ApiResponse({ status: 201, type: AlumniEvidenceSubmittedView })
  submit(@Body() dto: AlumniEvidenceSubmitDto, @Req() req: RoleScopedRequest) {
    const ctx = resolveAlumniOutcomesContext(req, dto.organization_id);
    return this.evidence.submit(ctx, FAMILY, dto.receipt_id);
  }

  @Post(':id/publish')
  @UseGuards(RolesGuard, AlumniOutcomesActivationGuard)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.METRIC_ACTIVATE })
  @ApiOperation({ summary: 'A different named approver publishes it' })
  @ApiResponse({ status: 201, type: AlumniEvidencePublishedView })
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AlumniEvidenceSchoolDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = resolveAlumniOutcomesContext(req, dto.organization_id);
    return this.evidence.publish(ctx, FAMILY, id);
  }

  @Get()
  @UseGuards(RolesGuard, AlumniOutcomesActivationGuard)
  @AdmitsSchoolGrant(EVIDENCE_READ)
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.GEOGRAPHY_READ })
  @ApiOperation({ summary: 'Versions in force (keyset, <=100)' })
  @ApiResponse({ status: 200, type: AlumniEvidencePageView })
  list(
    @Query() query: AlumniEvidenceListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = resolveAlumniOutcomesContext(req, query.organization_id);
    return this.evidence.pageInForce(ctx, FAMILY, query);
  }

  @Get(':subjectKey')
  @UseGuards(RolesGuard, AlumniOutcomesActivationGuard)
  @AdmitsSchoolGrant(EVIDENCE_READ)
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.GEOGRAPHY_READ })
  @ApiOperation({ summary: 'The version in force for one subject' })
  @ApiResponse({ status: 200, type: AlumniEvidenceVersionView })
  read(
    @Param('subjectKey', EvidenceSubjectKeyPipe) subjectKey: string,
    @Query() query: AlumniEvidenceSchoolDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = resolveAlumniOutcomesContext(req, query.organization_id);
    return this.evidence.readInForce(ctx, FAMILY, subjectKey);
  }
}
