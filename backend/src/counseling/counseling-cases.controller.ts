import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiCreatedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CounselingActor, counselingActor } from './counseling-actor';
import { CounselingCaseOpenService } from './counseling-case-open.service';
import { CounselingCaseReassignService } from './counseling-case-reassign.service';
import { CounselingDenialAuditFilter } from './counseling-denial-audit.filter';
import { CounselingIdempotencyGuard } from './counseling-idempotency.guard';
import {
  CounselingOperation,
  CounselingProfileGuard,
} from './counseling-profile.guard';
import {
  CaseAssignmentDto,
  CaseSummaryDto,
  OpenCaseDto,
  ReassignCaseDto,
} from './dto/case-open.dto';

/**
 * Case opening and reassignment (FR-004, FR-007). Both need an explicit
 * capability and are idempotent per intent; the profile guard answers 404 first
 * because the release profile admits no counseling operation (FR-009).
 */
@ApiTags('Counseling')
@ApiBearerAuth('supabase-jwt')
@Controller('counseling')
@CounselingOperation('counseling.cases')
@UseGuards(SupabaseGuard, CounselingProfileGuard, RolesGuard)
@UseFilters(CounselingDenialAuditFilter)
export class CounselingCasesController {
  constructor(
    private readonly service: CounselingCaseOpenService,
    private readonly reassigner: CounselingCaseReassignService,
  ) {}

  @Post('referrals/:referralId/case')
  @SkipRoles()
  @UseGuards(CounselingIdempotencyGuard)
  @Throttle({ long: { limit: 60, ttl: 60000 } })
  @ApiOperation({ summary: 'Open the one case for a referral' })
  @ApiParam({ name: 'referralId', format: 'uuid' })
  @ApiCreatedResponse({ type: CaseSummaryDto })
  openCase(
    @Param('referralId', ParseUUIDPipe) referralId: string,
    @Body() dto: OpenCaseDto,
    @Req() req: RoleScopedRequest,
  ): Promise<CaseSummaryDto> {
    const actor: CounselingActor = counselingActor(req);
    return this.service.openCase(actor, referralId, dto);
  }

  @Post('cases/:caseId/assignments')
  @SkipRoles()
  @UseGuards(CounselingIdempotencyGuard)
  @Throttle({ long: { limit: 60, ttl: 60000 } })
  @ApiOperation({
    summary: 'Reassign a case: closes the prior interval, opens the new one',
  })
  @ApiParam({ name: 'caseId', format: 'uuid' })
  @ApiCreatedResponse({ type: CaseAssignmentDto })
  reassign(
    @Param('caseId', ParseUUIDPipe) caseId: string,
    @Body() dto: ReassignCaseDto,
    @Req() req: RoleScopedRequest,
  ): Promise<CaseAssignmentDto> {
    const actor: CounselingActor = counselingActor(req);
    return this.reassigner.reassign(actor, caseId, dto);
  }
}
