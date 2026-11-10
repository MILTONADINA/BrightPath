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
import { RolesGuard } from '../auth/roles.guard';
import {
  CounselingOperation,
  CounselingProfileGuard,
} from './counseling-profile.guard';
import { Roles } from '../auth/roles.decorator';
import { AuditService } from '../audit/audit.service';
import { COUNSELING_ROLES, auditCounseling } from './counseling.access';
import { CounselingPageQueryDto } from './dto/counseling-page-query.dto';
import { requireActorId } from '../common/require-actor-id';

/** Counseling read/aggregate endpoints (statistics, history, upcoming). */
@ApiTags('Counseling')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('counseling')
@CounselingOperation('counseling.queries')
@UseGuards(SupabaseGuard, CounselingProfileGuard, RolesGuard)
@UseFilters(CounselingDenialAuditFilter)
export class CounselingQueriesController {
  constructor(
    private readonly service: CounselingSessionsService,
    private readonly auditService: AuditService,
  ) {}

  private tenantOrThrow(req: RoleScopedRequest): string {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Missing tenant context');
    return tenantId;
  }

  @Get('statistics')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'Aggregate counseling statistics' })
  @ApiQuery({ name: 'counselorId', required: false })
  statistics(
    @Req() req: RoleScopedRequest,
    @Query('counselorId') counselorId?: string,
  ) {
    return this.service.getStatistics(
      this.tenantOrThrow(req),
      req.organizationScope,
      counselorId,
    );
  }

  @Get('students/:studentId/history')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: "A student's counseling history" })
  @ApiParam({ name: 'studentId', description: 'Student UUID' })
  history(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: RoleScopedRequest,
    @Query() page: CounselingPageQueryDto = new CounselingPageQueryDto(),
  ) {
    const tenantId = this.tenantOrThrow(req);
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
    );
  }

  @Get('counselors/:counselorId/upcoming')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'Upcoming scheduled sessions for a counselor' })
  @ApiParam({ name: 'counselorId', description: 'Counselor (staff) UUID' })
  async upcoming(
    @Param('counselorId', ParseUUIDPipe) counselorId: string,
    @Req() req: RoleScopedRequest,
    @Query() page: CounselingPageQueryDto = new CounselingPageQueryDto(),
  ) {
    const tenantId = this.tenantOrThrow(req);
    // A READ of confidential counseling PII has no mutation row as secondary
    // evidence. Await persistence before querying/returning the session details.
    await this.auditService.logAwait({
      tenantId,
      userId: requireActorId(req.user?.sub),
      action: 'READ',
      resourceType: 'CounselingSession',
      resourceId: counselorId,
      changes: { scope: 'counselor-upcoming' },
    });
    return this.service.upcomingForCounselor(
      tenantId,
      req.organizationScope,
      counselorId,
      page,
    );
  }
}
