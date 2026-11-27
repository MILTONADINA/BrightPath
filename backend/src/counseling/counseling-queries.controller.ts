import {
  Controller,
  Get,
  Param,
  Query,
  Req,
  UseFilters,
  UseGuards,
  ParseUUIDPipe,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { CounselingSessionsService } from './counseling-sessions.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CounselingDenialAuditFilter } from './counseling-denial-audit.filter';
import {
  CounselingOperation,
  CounselingProfileGuard,
} from './counseling-profile.guard';
import {
  CounselingCapabilityGuard,
  RequiresCounselingCapability,
} from './counseling-capability.guard';
import { COUNSELING_CAPABILITY } from './counseling-capability.service';
import { CounselingLegacyAccessService } from './counseling-legacy-access.service';
import { AuditService } from '../audit/audit.service';
import { auditCounseling } from './counseling.access';
import { counselingActor } from './counseling-actor';
import { CounselingPageQueryDto } from './dto/counseling-page-query.dto';
import { requireActorId } from '../common/require-actor-id';
import { counselingAuditFact } from './counseling-audit-fact.helper';

/** Counseling read/aggregate endpoints (statistics, history, upcoming). */
@ApiTags('Counseling')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('counseling')
@CounselingOperation('counseling.queries')
@UseGuards(SupabaseGuard, CounselingProfileGuard, CounselingCapabilityGuard)
@UseFilters(CounselingDenialAuditFilter)
export class CounselingQueriesController {
  constructor(
    private readonly service: CounselingSessionsService,
    private readonly auditService: AuditService,
    private readonly access: CounselingLegacyAccessService,
  ) {}

  private tenantOrThrow(req: RoleScopedRequest): string {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Missing tenant context');
    return tenantId;
  }

  @Get('statistics')
  @RequiresCounselingCapability(COUNSELING_CAPABILITY.STATISTICS_READ)
  @ApiOperation({ summary: 'Aggregate statistics over my own sessions' })
  @ApiQuery({ name: 'counselorId', required: false })
  statistics(
    @Req() req: RoleScopedRequest,
    @Query('counselorId') counselorId?: string,
  ) {
    const tenantId = this.tenantOrThrow(req);
    const { actorId } = counselingActor(req);
    return this.access
      .ownCounselor(tenantId, actorId, counselorId)
      .then((own) => {
        auditCounseling(this.auditService, req, 'READ', 'statistics');
        return this.service.getStatistics(tenantId, req.organizationScope, own);
      });
  }

  @Get('students/:studentId/history')
  @RequiresCounselingCapability(COUNSELING_CAPABILITY.SESSION_READ)
  @ApiOperation({ summary: "A student's counseling history" })
  @ApiParam({ name: 'studentId', description: 'Student UUID' })
  history(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: RoleScopedRequest,
    @Query() page: CounselingPageQueryDto = new CounselingPageQueryDto(),
  ) {
    const tenantId = this.tenantOrThrow(req);
    const { actorId } = counselingActor(req);
    return this.access.ownCounselor(tenantId, actorId).then((counselorId) => {
      auditCounseling(
        this.auditService,
        req,
        'READ',
        'student-history',
        studentId,
      );
      return this.service.findByStudent(
        tenantId,
        req.organizationScope,
        studentId,
        page,
        counselorId,
      );
    });
  }

  @Get('counselors/:counselorId/upcoming')
  @RequiresCounselingCapability(COUNSELING_CAPABILITY.SESSION_READ)
  @ApiOperation({ summary: 'Upcoming scheduled sessions for a counselor' })
  @ApiParam({ name: 'counselorId', description: 'Counselor (staff) UUID' })
  async upcoming(
    @Param('counselorId', ParseUUIDPipe) counselorId: string,
    @Req() req: RoleScopedRequest,
    @Query() page: CounselingPageQueryDto = new CounselingPageQueryDto(),
  ) {
    const tenantId = this.tenantOrThrow(req);
    const { actorId } = counselingActor(req);
    await this.access.ownCounselor(tenantId, actorId, counselorId);
    // A READ of confidential counseling PII has no mutation row as secondary
    // evidence. Await persistence before querying/returning the session details.
    await this.auditService.logAwait({
      tenantId,
      userId: requireActorId(req.user?.sub),
      action: 'READ',
      resourceType: 'CounselingSession',
      resourceId: counselorId,
      changes: counselingAuditFact({
        category: 'session',
        scope: 'counselor-upcoming',
        purpose: COUNSELING_CAPABILITY.SESSION_READ,
      }),
    });
    return this.service.upcomingForCounselor(
      tenantId,
      req.organizationScope,
      counselorId,
      page,
    );
  }
}
