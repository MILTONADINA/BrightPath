import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { StoredSchoolCapabilityGuard } from '../../auth/role-grants/stored-school-capability.guard';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ALUMNI_OUTCOMES_CAPABILITIES as CAP } from '../../common/capabilities/alumni-outcomes.capabilities';
import { ReplayedThrough } from '../../common/interceptors/idempotency.interceptor';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { PrismaService } from '../../prisma/prisma.service';
import {
  OutcomeAct,
  outcomeReplayView,
  outcomeRunner,
} from '../alumni-outcome-act.helper';
import {
  AlumniOutcomesActivationGuard,
  AlumniOutcomesOperation,
} from '../alumni-outcomes-activation.guard';
import { resolveAlumniOutcomesContext } from '../alumni-outcomes-scope.helper';
import {
  NAMED_EVIDENCE_APPROVER,
  type NamedEvidenceApprover,
} from '../governed-evidence/evidence-contract';
import {
  endJourneyEvidence,
  enterJourneyRecord,
  journeyRecordPage,
  verifyJourneyRecord,
} from './journey-record-acts.helper';
import { AlumniReceiptPageQueryDto } from './alumni-evidence-receipts.dto';
import {
  AlumniJourneyRecordDto,
  AlumniJourneyRecordEndDto,
  AlumniJourneyRecordEnterDto,
  AlumniJourneyRecordPageDto,
  AlumniJourneyRecordVerifyDto,
} from './journey-records.dto';

const ROW = 'BP-BLUEPRINT-0729-001' as const;
const AUTHORITY = { row: ROW, capability: CAP.METRIC_ACTIVATE };

const runner = (
  req: RoleScopedRequest,
  dto: { organization_id: string; intent_id: string },
  act: OutcomeAct,
  content: unknown,
) => {
  const ctx = resolveAlumniOutcomesContext(req, dto.organization_id);
  const request = {
    act,
    capability: CAP.METRIC_ACTIVATE,
    intentId: dto.intent_id,
    content,
    lock: 'alumni-evidence' as const,
  };
  return { ctx, run: outcomeRunner(req, ctx, request) };
};

/** FR-021: one person records a journey's evidence, another verifies it. */
@ApiTags('Alumni Outcomes')
@ApiBearerAuth('supabase-jwt')
@Controller('alumni/outcomes/journey-records')
@UseGuards(
  SupabaseGuard,
  AlumniOutcomesActivationGuard,
  StoredSchoolCapabilityGuard,
)
export class AlumniJourneyRecordsController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(NAMED_EVIDENCE_APPROVER)
    private readonly approvers: NamedEvidenceApprover,
  ) {}

  @Get()
  @AlumniOutcomesOperation(AUTHORITY)
  @ApiOperation({ summary: 'Journey records of the school (keyset, <=100)' })
  @ProjectedResponse(AlumniJourneyRecordPageDto)
  list(
    @Query() query: AlumniReceiptPageQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = resolveAlumniOutcomesContext(req, query.organization_id);
    return journeyRecordPage(this.prisma, ctx, query);
  }

  @Post()
  @ReplayedThrough(outcomeReplayView('JOURNEY_ENTER', CAP.METRIC_ACTIVATE))
  @AlumniOutcomesOperation(AUTHORITY)
  @ApiOperation({ summary: "Record a journey's evidence" })
  @ProjectedResponse(AlumniJourneyRecordDto, { created: true })
  enter(
    @Body() dto: AlumniJourneyRecordEnterDto,
    @Req() req: RoleScopedRequest,
  ) {
    const { intent_id, organization_id, ...content } = dto;
    void intent_id;
    void organization_id;
    const { ctx, run } = runner(req, dto, 'JOURNEY_ENTER', content);
    return enterJourneyRecord(this.prisma, ctx, dto, run);
  }

  @Post(':id/verify')
  @ReplayedThrough(outcomeReplayView('JOURNEY_VERIFY', CAP.METRIC_ACTIVATE))
  @AlumniOutcomesOperation(AUTHORITY)
  @ApiOperation({ summary: 'A different named approver verifies it' })
  @ProjectedResponse(AlumniJourneyRecordDto, { created: true })
  verify(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AlumniJourneyRecordVerifyDto,
    @Req() req: RoleScopedRequest,
  ) {
    const request = { id, reviewed: dto.reviewed_digest };
    const { ctx, run } = runner(req, dto, 'JOURNEY_VERIFY', request);
    return verifyJourneyRecord(this.prisma, ctx, request, this.approvers, run);
  }

  @Post(':id/end')
  @ReplayedThrough(outcomeReplayView('JOURNEY_END', CAP.METRIC_ACTIVATE))
  @AlumniOutcomesOperation(AUTHORITY)
  @ApiOperation({ summary: 'End or withdraw one of the three evidences' })
  @ProjectedResponse(AlumniJourneyRecordDto, { created: true })
  end(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AlumniJourneyRecordEndDto,
    @Req() req: RoleScopedRequest,
  ) {
    const content = { id, evidence: dto.evidence, reason: dto.reason };
    const { ctx, run } = runner(req, dto, 'JOURNEY_END', content);
    return endJourneyEvidence(this.prisma, ctx, id, dto, run);
  }
}
