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
  AdmissionsApplicationQueuePageDto,
  AdmissionsApplicationReadModelDto,
  AdmissionsApplicationScopeQueryDto,
  AdmissionsListApplicationsQueryDto,
  AdmissionsReviewerPacketDto,
} from './dto/list-applications.query.dto';

const NOT_FOUND_DESCRIPTION =
  'RELEASE.OPERATION.DISABLED (profile) or RESOURCE.NOT_FOUND (no grant, foreign school or unknown id)';

/**
 * Admissions read routes (FR-003, FR-005, FR-018). AdmissionsReleaseGuard runs first
 * and answers RELEASE.OPERATION.DISABLED while FIRST_SCHOOL_PORTAL_V1 does not admit
 * the bound row, so no read happens in that profile. The spec binds the list to
 * "all" rows; these reads are bound to BP-APPLICATION-REVIEW-001 (the queue the
 * reviewer works from) until LB-09 assigns a catalogue id (open question).
 */
@ApiTags('Admissions')
@ApiBearerAuth('supabase-jwt')
@Controller()
@UseGuards(AdmissionsReleaseGuard, SupabaseGuard, RolesGuard)
export class AdmissionsApplicationReadController {
  constructor(private readonly queries: AdmissionsApplicationQueryService) {}

  @Get('admissions/applications')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @AdmissionsOperation('BP-APPLICATION-REVIEW-001')
  @ApiOperation({
    summary: 'Applications queue (keyset LIVE_KEYSET, limit <= 100)',
  })
  @ApiOkResponse({ type: AdmissionsApplicationQueuePageDto })
  @ApiResponse({ status: 400, description: 'Invalid pagination cursor' })
  @ApiResponse({ status: 404, description: NOT_FOUND_DESCRIPTION })
  list(
    @Req() req: Request,
    @Query() query: AdmissionsListApplicationsQueryDto,
  ): Promise<AdmissionsApplicationQueuePageDto> {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.queries.list(tenant_id, actorId, query);
  }

  @Get('admissions/applications/:id')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @AdmissionsOperation('BP-APPLICATION-REVIEW-001')
  @ApiOperation({
    summary:
      'Application read model: state, review, decision, offers, reservation, response and a display state that never reads as admitted',
  })
  @ApiParam({ name: 'id', description: 'Application id', format: 'uuid' })
  @ApiOkResponse({ type: AdmissionsApplicationReadModelDto })
  @ApiResponse({ status: 404, description: NOT_FOUND_DESCRIPTION })
  get(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: AdmissionsApplicationScopeQueryDto,
  ): Promise<AdmissionsApplicationReadModelDto> {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.queries.get(tenant_id, actorId, id, query.organization_id);
  }

  @Get('admissions/applications/:id/review-packet')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @AdmissionsOperation('BP-APPLICATION-REVIEW-001')
  @ApiOperation({
    summary:
      'Minimum decision packet for a reviewer (closed field allowlist; no contact data or evidence content)',
  })
  @ApiParam({ name: 'id', description: 'Application id', format: 'uuid' })
  @ApiOkResponse({ type: AdmissionsReviewerPacketDto })
  @ApiResponse({ status: 404, description: NOT_FOUND_DESCRIPTION })
  reviewPacket(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: AdmissionsApplicationScopeQueryDto,
  ): Promise<AdmissionsReviewerPacketDto> {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.queries.reviewPacket(
      tenant_id,
      actorId,
      id,
      query.organization_id,
    );
  }
}
