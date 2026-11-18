import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { mutationIdentity } from '../enrollments/enrollment-mutation-identity';
import { AdmissionsApplicationQueryService } from './admissions-application-query.service';
import {
  AdmissionsOperation,
  AdmissionsReleaseGuard,
} from './admissions-release.guard';
import {
  AdmissionsLeadFollowUpHistoryPageDto,
  AdmissionsLeadFollowUpHistoryQueryDto,
} from './dto/list-applications.query.dto';

/**
 * Lead inbox follow-up history (FR-015 screen: "follow-up history with truthful
 * failure state"). Bound to BP-LEAD-FOLLOWUP-001, so the release guard answers
 * RELEASE.OPERATION.DISABLED while FIRST_SCHOOL_PORTAL_V1 does not admit it, and
 * reads need 'admissions.lead_review' in the selected school.
 */
@ApiTags('Admissions')
@ApiBearerAuth('supabase-jwt')
@Controller()
@UseGuards(AdmissionsReleaseGuard, SupabaseGuard, RolesGuard)
export class AdmissionsLeadHistoryController {
  constructor(private readonly queries: AdmissionsApplicationQueryService) {}

  @Get('leads/:id/follow-ups')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @AdmissionsOperation('BP-LEAD-FOLLOWUP-001')
  @ApiOperation({
    summary: 'Follow-up history of one lead (keyset, limit <= 100)',
  })
  @ApiParam({ name: 'id', description: 'Lead id', format: 'uuid' })
  @ApiOkResponse({ type: AdmissionsLeadFollowUpHistoryPageDto })
  @ApiResponse({ status: 400, description: 'Invalid pagination cursor' })
  @ApiResponse({
    status: 404,
    description:
      'RELEASE.OPERATION.DISABLED (profile) or RESOURCE.NOT_FOUND (unknown, expired or out-of-scope lead)',
  })
  history(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: AdmissionsLeadFollowUpHistoryQueryDto,
  ): Promise<AdmissionsLeadFollowUpHistoryPageDto> {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.queries.leadFollowUps(tenant_id, actorId, id, query);
  }
}
