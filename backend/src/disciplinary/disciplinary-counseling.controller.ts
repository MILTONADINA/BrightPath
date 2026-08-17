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
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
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
  CreateCounselingSessionDto,
  UpdateCounselingSessionDto,
} from './dto/disciplinary.dto';

@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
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
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    auditCounseling(this.auditService, req, 'CREATE', 'create');
    // counselor_id is an FK to staff.id (nullable), NOT the auth-user id. Resolve
    // the caller's staff row from their JWT sub; stamping sub directly violated
    // the FK and 409'd every create. Falls back to null when the caller has no
    // staff row (e.g. platform admin).
    const staff = await this.prisma.staff.findFirst({
      where: {
        user_id: req.user?.sub ?? '',
        tenant_id: tenantId,
        deleted_at: null,
      },
      select: { id: true },
    });
    return this.disciplinaryService.createCounselingSession({
      ...data,
      tenant_id: tenantId,
      counselor_id: staff?.id ?? null,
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
    const tenantId = req.user?.tenant_id ?? '';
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
    const tenantId = req.user?.tenant_id ?? '';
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
    const tenantId = req.user?.tenant_id ?? '';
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
    const tenantId = req.user?.tenant_id ?? '';
    const from = toValidDate(fromDate, 'fromDate');
    const to = toValidDate(toDate, 'toDate');
    if ((from && !to) || (!from && to)) {
      throw new BadRequestException(
        'fromDate and toDate must be provided together',
      );
    }
    const dateRange = from && to ? { from, to } : undefined;
    return this.disciplinaryService.getDisciplinaryStats(tenantId, dateRange);
  }
}
