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
import { DisciplinaryService } from './disciplinary.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { auditCounseling } from '../counseling/counseling.access';
import { CounselingProfileGuard } from '../counseling/counseling-profile.guard';
import { CounselingCapabilityGuard } from '../counseling/counseling-capability.guard';
import { COUNSELING_CAPABILITY as CAP } from '../counseling/counseling-capability.service';
import { CounselingLegacyRoute } from '../counseling/counseling-legacy-route.decorator';
import { DISCIPLINE_MANAGE_ROLES } from './disciplinary-access';
import {
  counselingCallerOf,
  resolveStatsDateRange,
  sessionListFilters,
} from './disciplinary-counseling-request.helper';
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
@UseGuards(SupabaseGuard)
export class DisciplinaryCounselingController {
  constructor(
    private readonly disciplinaryService: DisciplinaryService,
    private readonly auditService: AuditService,
  ) {}

  @Post('counseling')
  @UseGuards(CounselingProfileGuard, CounselingCapabilityGuard)
  @CounselingLegacyRoute('counseling.sessions', CAP.SESSION_WRITE)
  @Throttle(MUTATION)
  @ApiOperation({ summary: 'Create a counseling session' })
  @ApiResponse({ status: 201, description: 'Counseling session created' })
  createCounselingSession(
    @Body() data: CreateCounselingSessionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const caller = counselingCallerOf(req);
    auditCounseling(this.auditService, req, 'CREATE', 'create');
    return this.disciplinaryService.createCounselingSession(caller, data);
  }

  @Get('counseling')
  @UseGuards(CounselingProfileGuard, CounselingCapabilityGuard)
  @CounselingLegacyRoute('counseling.sessions', CAP.SESSION_READ)
  @Throttle(READ)
  @ApiOperation({ summary: 'List counseling sessions' })
  @ApiResponse({ status: 200, description: 'Up to 100 sessions' })
  findCounselingSessions(
    @Req() req: RoleScopedRequest,
    @Query('studentId') studentId?: string,
    @Query('counselorId') counselorId?: string,
    @Query('type') type?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const caller = counselingCallerOf(req);
    auditCounseling(this.auditService, req, 'READ', 'list');
    return this.disciplinaryService.findCounselingSessions(
      caller,
      sessionListFilters({ studentId, counselorId, type, fromDate, toDate }),
    );
  }

  @Patch('counseling/:id')
  @UseGuards(CounselingProfileGuard, CounselingCapabilityGuard)
  @CounselingLegacyRoute('counseling.sessions', CAP.SESSION_WRITE)
  @Throttle(MUTATION)
  @ApiOperation({ summary: 'Update a counseling session' })
  @ApiResponse({ status: 200, description: 'Counseling session updated' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  updateCounselingSession(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateCounselingSessionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const caller = counselingCallerOf(req);
    auditCounseling(this.auditService, req, 'UPDATE', 'update', id);
    return this.disciplinaryService.updateCounselingSession(id, caller, data);
  }

  @Get('students/:studentId/summary')
  @UseGuards(CounselingProfileGuard, CounselingCapabilityGuard)
  @CounselingLegacyRoute('counseling.queries', CAP.SESSION_READ)
  @Throttle(READ)
  @ApiOperation({ summary: 'Get student behavior summary' })
  @ApiParam({ name: 'studentId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Student behavior summary' })
  getStudentBehaviorSummary(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.disciplinaryService.getStudentBehaviorSummary(
      studentId,
      counselingCallerOf(req),
    );
  }

  @Get('stats')
  @UseGuards(RolesGuard)
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @Throttle(READ)
  @ApiOperation({ summary: 'Get disciplinary statistics' })
  @ApiResponse({ status: 200, description: 'Disciplinary statistics' })
  getStats(
    @Req() req: RoleScopedRequest,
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
