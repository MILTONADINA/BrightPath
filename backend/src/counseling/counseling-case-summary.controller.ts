import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CounselingActor, counselingActor } from './counseling-actor';
import { CounselingCaseSummaryService } from './counseling-case-summary.service';
import { CounselingDenialAuditFilter } from './counseling-denial-audit.filter';
import {
  CounselingOperation,
  CounselingProfileGuard,
} from './counseling-profile.guard';
import { CaseSummaryDto } from './dto/case-open.dto';

/**
 * The assigned professional's minimum case read (US-10.2). Authorised by
 * capability plus a current case assignment, never by a role list, so the route
 * declares @SkipRoles() (authentication still required). The release profile
 * admits no counseling operation (FR-009), so the profile guard answers 404
 * before this handler runs. A read has no effect, so it takes no intent.
 */
@ApiTags('Counseling')
@ApiBearerAuth('supabase-jwt')
@Controller('counseling/cases/:caseId')
@CounselingOperation('counseling.case-summary')
@UseGuards(SupabaseGuard, CounselingProfileGuard, RolesGuard)
@UseFilters(CounselingDenialAuditFilter)
export class CounselingCaseSummaryController {
  constructor(private readonly service: CounselingCaseSummaryService) {}

  @Get()
  @SkipRoles()
  @Throttle({ long: { limit: 120, ttl: 60000 } })
  @ApiOperation({
    summary: 'Read the minimum summary of a case assigned to the caller',
  })
  @ApiParam({ name: 'caseId', format: 'uuid' })
  @ApiOkResponse({
    type: CaseSummaryDto,
    description: 'Case id, referral id and lifecycle state only',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiNotFoundResponse({
    description:
      'COUNSELING.CASE.NOT_FOUND for every refusal (absent case, other tenant or school, no capability, no current assignment), or RELEASE.OPERATION.DISABLED',
  })
  @ApiTooManyRequestsResponse({ description: 'Rate limit exceeded' })
  readSummary(
    @Param('caseId', ParseUUIDPipe) caseId: string,
    @Req() req: RoleScopedRequest,
  ): Promise<CaseSummaryDto> {
    const actor: CounselingActor = counselingActor(req);
    return this.service.readSummary(actor, caseId);
  }
}
