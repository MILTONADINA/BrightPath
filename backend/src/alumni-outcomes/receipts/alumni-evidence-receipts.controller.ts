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
  AlumniOutcomesActivationGuard,
  AlumniOutcomesOperation,
} from '../alumni-outcomes-activation.guard';
import { resolveAlumniOutcomesContext } from '../alumni-outcomes-scope.helper';
import {
  NAMED_EVIDENCE_APPROVER,
  type NamedEvidenceApprover,
} from '../governed-evidence/evidence-contract';
import { actRequest } from './act-guard.helper';
import {
  AlumniReceiptDto,
  AlumniReceiptEnterDto,
  AlumniReceiptMeasurePageDto,
  AlumniReceiptPageDto,
  AlumniReceiptPageQueryDto,
  AlumniReceiptVerifyDto,
} from './alumni-evidence-receipts.dto';
import { AlumniEvidenceReceiptsService } from './alumni-evidence-receipts.service';
import { receiptReplayView } from './receipt-replay.view';
import { measurePage, receiptPage } from './receipt-pages.helper';

const ROW = 'BP-BLUEPRINT-0726-001' as const;

/** FR-019: receipts written from the school's records, entered then verified. */
@ApiTags('Alumni Outcomes')
@ApiBearerAuth('supabase-jwt')
@Controller('alumni/outcomes/receipts')
@UseGuards(
  SupabaseGuard,
  AlumniOutcomesActivationGuard,
  StoredSchoolCapabilityGuard,
)
export class AlumniEvidenceReceiptsController {
  constructor(
    private readonly receipts: AlumniEvidenceReceiptsService,
    private readonly prisma: PrismaService,
    @Inject(NAMED_EVIDENCE_APPROVER)
    private readonly approvers: NamedEvidenceApprover,
  ) {}

  @Get('measures')
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.METRIC_ACTIVATE })
  @ApiOperation({ summary: 'Active measures to pick from (keyset, <=100)' })
  @ProjectedResponse(AlumniReceiptMeasurePageDto)
  measures(
    @Query() query: AlumniReceiptPageQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = resolveAlumniOutcomesContext(req, query.organization_id);
    return measurePage(this.prisma, ctx, query);
  }

  @Get()
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.METRIC_ACTIVATE })
  @ApiOperation({ summary: 'Receipts of the school (keyset, <=100)' })
  @ProjectedResponse(AlumniReceiptPageDto)
  list(
    @Query() query: AlumniReceiptPageQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = resolveAlumniOutcomesContext(req, query.organization_id);
    return receiptPage(this.prisma, ctx, query);
  }

  @Post()
  @ReplayedThrough(receiptReplayView('ENTER'))
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.METRIC_ACTIVATE })
  @ApiOperation({ summary: "Enter a receipt from the school's records" })
  @ProjectedResponse(AlumniReceiptDto, { created: true })
  enter(@Body() dto: AlumniReceiptEnterDto, @Req() req: RoleScopedRequest) {
    const ctx = resolveAlumniOutcomesContext(req, dto.organization_id);
    const content = {
      family: dto.family,
      definition_id: dto.definition_id,
      reason_code: dto.reason_code,
    };
    return this.receipts.enter(
      actRequest(req, ctx, 'ENTER', dto.intent_id, content),
      content,
    );
  }

  @Post(':id/verify')
  @ReplayedThrough(receiptReplayView('VERIFY'))
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.METRIC_ACTIVATE })
  @ApiOperation({ summary: 'A different named approver verifies it' })
  @ProjectedResponse(AlumniReceiptDto, { created: true })
  verify(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AlumniReceiptVerifyDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = resolveAlumniOutcomesContext(req, dto.organization_id);
    const request = actRequest(req, ctx, 'VERIFY', dto.intent_id, {
      id,
      reviewed: dto.reviewed_digest,
    });
    // The writing transaction is read committed, so the approver is asked on
    // it and no nomination is withdrawn before it commits (FR-026).
    return this.receipts.verify(
      request,
      id,
      dto.reviewed_digest,
      this.approvers,
    );
  }
}
