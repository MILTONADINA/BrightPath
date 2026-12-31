import {
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ApproverPathSchoolGuard } from '../approver-grants/approver-path-school.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  AlumniEvidenceQueueGuard,
  EVIDENCE_QUEUE_FAMILIES,
} from './alumni-evidence-queue.guard';
import { AlumniEvidenceQueueService } from './alumni-evidence-queue.service';
import {
  AlumniEvidenceQueueQueryDto,
  PendingEvidenceSubmissionPageView,
  VerifiedEvidenceReceiptPageView,
} from './dto/alumni-evidence-queue.dto';

const familyPipe = new ParseEnumPipe(
  Object.fromEntries(Object.keys(EVIDENCE_QUEUE_FAMILIES).map((k) => [k, k])),
);

const context = (req: AuthenticatedRequest, organizationId: string) => ({
  tenantId: requireTenantId(req.user?.tenant_id),
  organizationId,
  actorId: requireActorId(req.user?.sub ?? req.user?.userId),
});

/** J177-J179: what a named approver picks from. Reads only. */
@ApiTags('Alumni Outcomes')
@ApiBearerAuth('supabase-jwt')
@Controller('alumni/outcomes/schools/:organizationId')
@UseGuards(SupabaseGuard, ApproverPathSchoolGuard, AlumniEvidenceQueueGuard)
export class AlumniEvidenceQueueController {
  constructor(private readonly queue: AlumniEvidenceQueueService) {}

  @Get('evidence-receipts/:family')
  @ApiOperation({ summary: 'Verified receipts (keyset, <=100)' })
  @ProjectedResponse(VerifiedEvidenceReceiptPageView)
  receipts(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('family', familyPipe) family: string,
    @Query() query: AlumniEvidenceQueueQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.queue.receipts(
      context(req, organizationId),
      EVIDENCE_QUEUE_FAMILIES[family].family,
      query,
    );
  }

  @Get('evidence-submissions/:family')
  @ApiOperation({ summary: 'Submissions awaiting publication (keyset, <=100)' })
  @ProjectedResponse(PendingEvidenceSubmissionPageView)
  pending(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('family', familyPipe) family: string,
    @Query() query: AlumniEvidenceQueueQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.queue.pending(
      context(req, organizationId),
      EVIDENCE_QUEUE_FAMILIES[family].family,
      query,
    );
  }
}
