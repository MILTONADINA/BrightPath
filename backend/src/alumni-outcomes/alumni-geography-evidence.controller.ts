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
import { StoredSchoolCapabilityGuard } from '../auth/role-grants/stored-school-capability.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { receiptReplayView } from './receipts/receipt-replay.view';
import { ProjectedResponse } from '../common/validation/response-projection';
import { ALUMNI_OUTCOMES_CAPABILITIES as CAP } from '../common/capabilities/alumni-outcomes.capabilities';
import {
  AlumniOutcomesActivationGuard,
  AlumniOutcomesOperation,
} from './alumni-outcomes-activation.guard';
import { resolveAlumniOutcomesContext } from './alumni-outcomes-scope.helper';
import { GovernedAlumniEvidenceService } from './governed-evidence/governed-alumni-evidence.service';
import {
  AlumniEvidenceListQueryDto,
  AlumniEvidencePageDto,
  AlumniEvidencePublishDto,
  AlumniEvidencePublicationResultDto,
  AlumniEvidenceSchoolDto,
  AlumniEvidenceSubjectParamDto,
  AlumniEvidenceSubmissionResultDto,
  AlumniEvidenceSubmitDto,
  AlumniEvidenceVersionDto,
} from './dto/alumni-outcomes-evidence.dto';
import {
  publishRunner,
  submitRunner,
} from './receipts/publication-steps.helper';

const ROW = 'BP-BLUEPRINT-0728-001';
const FAMILY = 'GEOGRAPHY';

/**
 * J178: geography projection evidence. Submit (creator), publish (a different school-named approver),
 * and read. A correction is a newer receipt that supersedes the one in force; a
 * version ends when it expires. PROVISIONAL: submit and publish use the stored
 * metric activation capability; the named approver separates the two people.
 */
@ApiTags('Alumni Outcomes')
@ApiBearerAuth('supabase-jwt')
@Controller('alumni/outcomes/evidence/geography')
@UseGuards(
  SupabaseGuard,
  AlumniOutcomesActivationGuard,
  StoredSchoolCapabilityGuard,
)
export class AlumniGeographyEvidenceController {
  constructor(private readonly evidence: GovernedAlumniEvidenceService) {}

  @Post()
  @ReplayedThrough(receiptReplayView('SUBMIT'))
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.METRIC_ACTIVATE })
  @ApiOperation({ summary: 'Submit a verified receipt for review' })
  @ProjectedResponse(AlumniEvidenceSubmissionResultDto, { created: true })
  submit(@Body() dto: AlumniEvidenceSubmitDto, @Req() req: RoleScopedRequest) {
    const ctx = resolveAlumniOutcomesContext(req, dto.organization_id);
    return this.evidence.submit(
      ctx,
      FAMILY,
      dto.receipt_id,
      submitRunner(req, ctx, FAMILY, dto),
    );
  }

  @Post(':id/publish')
  @ReplayedThrough(receiptReplayView('PUBLISH'))
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.METRIC_ACTIVATE })
  @ApiOperation({ summary: 'A different named approver publishes it' })
  @ProjectedResponse(AlumniEvidencePublicationResultDto, { created: true })
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AlumniEvidencePublishDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = resolveAlumniOutcomesContext(req, dto.organization_id);
    return this.evidence.publish(
      ctx,
      FAMILY,
      id,
      publishRunner(req, ctx, FAMILY, id, dto),
    );
  }

  @Get()
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.GEOGRAPHY_READ })
  @ApiOperation({ summary: 'Versions in force (keyset, <=100)' })
  @ProjectedResponse(AlumniEvidencePageDto)
  list(
    @Query() query: AlumniEvidenceListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = resolveAlumniOutcomesContext(req, query.organization_id);
    return this.evidence.pageInForce(ctx, FAMILY, query);
  }

  @Get(':subjectKey')
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.GEOGRAPHY_READ })
  @ApiOperation({ summary: 'The version in force for one subject' })
  @ProjectedResponse(AlumniEvidenceVersionDto)
  read(
    @Param() { subjectKey }: AlumniEvidenceSubjectParamDto,
    @Query() query: AlumniEvidenceSchoolDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = resolveAlumniOutcomesContext(req, query.organization_id);
    return this.evidence.readInForce(ctx, FAMILY, subjectKey);
  }
}
