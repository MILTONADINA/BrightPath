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
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { DisciplinaryService } from './disciplinary.service';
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
import { resolveStatsDateRange } from './disciplinary-counseling-request.helper';
import {
  CreateCounselingSessionDto,
  UpdateCounselingSessionDto,
} from './dto/disciplinary.dto';
import { disciplineActorOf } from './disciplinary-sanction-update.helper';
import {
  CONDUCT_MUTATION_THROTTLE as MUTATION,
  CONDUCT_READ_THROTTLE as READ,
} from './conduct/conduct-throttle';

@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class DisciplinaryCounselingController {
  constructor(
    private readonly disciplinaryService: DisciplinaryService,
    private readonly auditService: AuditService,
  ) {}

  // ========== COUNSELING ==========
  @Post('counseling')
  @Roles(...COUNSELING_ROLES)
  @Throttle(MUTATION)
  @ApiOperation({ summary: 'Create a counseling session' })
  @ApiResponse({ status: 201, description: 'Counseling session created' })
  createCounselingSession(
    @Body() data: CreateCounselingSessionDto,
    @Req() req: Request,
  ) {
    const actor = disciplineActorOf(req);
    auditCounseling(this.auditService, req, 'CREATE', 'create');
    return this.disciplinaryService.createCounselingSession(actor, data);
  }

  @Get('counseling')
  @Roles(...COUNSELING_ROLES)
  @Throttle(READ)
  @ApiOperation({ summary: 'List counseling sessions' })
  @ApiResponse({ status: 200, description: 'Up to 100 sessions' })
  findCounselingSessions(
    @Req() req: Request,
    @Query('studentId') studentId?: string,
    @Query('counselorId') counselorId?: string,
    @Query('type') type?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const actor = disciplineActorOf(req);
    auditCounseling(this.auditService, req, 'READ', 'list');
    return this.disciplinaryService.findCounselingSessions(actor, {
      studentId,
      counselorId,
      type,
      fromDate: toValidDate(fromDate, 'fromDate'),
      toDate: toValidDate(toDate, 'toDate'),
    });
  }

  @Patch('counseling/:id')
  @Roles(...COUNSELING_ROLES)
  @Throttle(MUTATION)
  @ApiOperation({ summary: 'Update a counseling session' })
  @ApiResponse({ status: 200, description: 'Counseling session updated' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  updateCounselingSession(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateCounselingSessionDto,
    @Req() req: Request,
  ) {
    const actor = disciplineActorOf(req);
    auditCounseling(this.auditService, req, 'UPDATE', 'update', id);
    return this.disciplinaryService.updateCounselingSession(id, actor, data);
  }

  // ========== SUMMARIES & STATS ==========
  @Get('students/:studentId/summary')
  @Roles(...COUNSELING_ROLES)
  @Throttle(READ)
  @ApiOperation({ summary: 'Get student behavior summary' })
  @ApiParam({ name: 'studentId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Student behavior summary' })
  getStudentBehaviorSummary(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: Request,
  ) {
    return this.disciplinaryService.getStudentBehaviorSummary(
      studentId,
      disciplineActorOf(req),
    );
  }

  @Get('stats')
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @Throttle(READ)
  @ApiOperation({ summary: 'Get disciplinary statistics' })
  @ApiResponse({ status: 200, description: 'Disciplinary statistics' })
  getStats(
    @Req() req: Request,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const dateRange = resolveStatsDateRange(fromDate, toDate);
    return this.disciplinaryService.getDisciplinaryStats(
      disciplineActorOf(req),
      dateRange,
    );
  }
}
