import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { DisciplinaryService } from './disciplinary.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { toValidDate } from '../common/date-query.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  COUNSELING_ROLES,
  auditCounseling,
} from '../counseling/counseling.access';
import { DISCIPLINE_MANAGE_ROLES } from './disciplinary-access';
import {
  resolveCounselorStaffId,
  resolveStatsDateRange,
} from './disciplinary-counseling-request.helper';
import {
  CreateCounselingSessionDto,
  UpdateCounselingSessionDto,
} from './dto/disciplinary.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class DisciplinaryCounselingController {
  constructor(
    private readonly disciplinaryService: DisciplinaryService,
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  // ========== COUNSELING ==========
  @Post('counseling')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'Create a counseling session' })
  async createCounselingSession(
    @Body() data: CreateCounselingSessionDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    auditCounseling(this.auditService, req, 'CREATE', 'create');
    // counselor_id is an FK to staff.id (nullable), NOT the auth-user id —
    // see resolveCounselorStaffId for why the JWT sub must not be stamped.
    const counselorId = await resolveCounselorStaffId(
      this.prisma,
      tenantId,
      requireActorId(req.user?.sub),
    );
    return this.disciplinaryService.createCounselingSession({
      ...data,
      tenant_id: tenantId,
      counselor_id: counselorId,
    });
  }

  @Get('counseling')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'List counseling sessions' })
  findCounselingSessions(
    @Req() req: Request,
    @Query('studentId') studentId?: string,
    @Query('counselorId') counselorId?: string,
    @Query('type') type?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    auditCounseling(this.auditService, req, 'READ', 'list');
    return this.disciplinaryService.findCounselingSessions(tenantId, {
      studentId,
      counselorId,
      type,
      fromDate: toValidDate(fromDate, 'fromDate'),
      toDate: toValidDate(toDate, 'toDate'),
    });
  }

  @Patch('counseling/:id')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'Update a counseling session' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  updateCounselingSession(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateCounselingSessionDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    auditCounseling(this.auditService, req, 'UPDATE', 'update', id);
    return this.disciplinaryService.updateCounselingSession(id, tenantId, data);
  }

  // ========== SUMMARIES & STATS ==========
  @Get('students/:studentId/summary')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'Get student behavior summary' })
  @ApiParam({ name: 'studentId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Student behavior summary' })
  getStudentBehaviorSummary(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.disciplinaryService.getStudentBehaviorSummary(
      studentId,
      tenantId,
    );
  }

  @Get('stats')
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Get disciplinary statistics' })
  @ApiResponse({ status: 200, description: 'Disciplinary statistics' })
  getStats(
    @Req() req: Request,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const dateRange = resolveStatsDateRange(fromDate, toDate);
    return this.disciplinaryService.getDisciplinaryStats(tenantId, dateRange);
  }
}
