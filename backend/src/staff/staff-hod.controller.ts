import { Body, Controller, Get, UseGuards, Req, Query } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { StaffHodService } from './staff-hod.service';
import { WorkAndLeaveHelper } from './work-and-leave.helper';
import { Id, Op, Wl, type WlActor } from './dto/work-and-leave.dto';
import * as D from './dto/work-and-leave.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  HodAssignmentsQueryDto,
  EligibleHodQueryDto,
  DepartmentPresetsQueryDto,
} from './dto/hod-query.dto';

type AuthedReq = Request & { user?: { sub?: string; tenant_id?: string } };

@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class StaffHodController {
  constructor(
    private readonly hod: StaffHodService,
    private readonly wl: WorkAndLeaveHelper,
  ) {}

  private tenant(req: AuthedReq): Promise<string> {
    return this.hod.resolveTenantId(req.user?.tenant_id, req.user?.sub);
  }

  @Get('hod-assignments')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'List HOD assignments for the tenant' })
  @ApiResponse({ status: 200, description: 'List of HOD assignments returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async listAssignments(
    @Req() req: AuthedReq,
    @Query() query: HodAssignmentsQueryDto,
  ) {
    return this.hod.listAssignments(await this.tenant(req), query.departmentId);
  }

  @Get('hod-assignments/orphaned-count')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Count HOD assignments with a missing staff profile',
  })
  @ApiResponse({ status: 200, description: 'Orphaned-count returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async orphanedCount(@Req() req: AuthedReq) {
    return this.hod.orphanedCount(await this.tenant(req));
  }

  @Get('eligible-hod')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'List staff eligible to be HOD' })
  @ApiResponse({ status: 200, description: 'List of eligible staff returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async eligibleHod(
    @Req() req: AuthedReq,
    @Query() query: EligibleHodQueryDto,
  ) {
    return this.hod.eligibleHod(await this.tenant(req), query.schoolId);
  }

  @Get('department-presets')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Department presets for an institution level' })
  @ApiResponse({
    status: 200,
    description: 'List of department presets returned',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  departmentPresets(@Query() query: DepartmentPresetsQueryDto) {
    return this.hod.departmentPresets(query.level);
  }

  @Get('institution-level')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: "Resolve the tenant's institution level" })
  @ApiResponse({ status: 200, description: 'Institution level returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async institutionLevel(@Req() req: AuthedReq) {
    return this.hod.institutionLevel(await this.tenant(req));
  }

  // ── Timesheets (feature 43): a human approves; events and totals never do ──

  @Op('POST timesheets', 'Prepare a draft timesheet', 'MANAGER')
  prepareTimesheet(@Body() dto: D.TimesheetPrepareDto, @Wl() a: WlActor) {
    return this.wl.prepareTimesheet(a, dto);
  }

  @Op('GET timesheets/:id', 'Read a timesheet with its observations')
  timesheet(@Id() id: string, @Wl() a: WlActor) {
    return this.wl.getTimesheet(a, id);
  }

  @Op('POST timesheets/:id/approve', 'Approve a timesheet version', 'MANAGER')
  approveTimesheet(
    @Id() id: string,
    @Body() dto: D.TimesheetDecisionDto,
    @Wl() a: WlActor,
  ) {
    return this.wl.decideTimesheet(a, id, 'APPROVE', dto);
  }

  @Op(
    'POST timesheets/:id/corrections',
    'Correct a timesheet (new version)',
    'MANAGER',
  )
  correctTimesheet(
    @Id() id: string,
    @Body() dto: D.TimesheetCorrectionDto,
    @Wl() a: WlActor,
  ) {
    return this.wl.decideTimesheet(a, id, 'CORRECT', dto);
  }
}
