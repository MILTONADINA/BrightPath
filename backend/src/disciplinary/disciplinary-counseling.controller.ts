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
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateCounselingSessionDto,
  UpdateCounselingSessionDto,
} from './dto/disciplinary.dto';

@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class DisciplinaryCounselingController {
  constructor(private readonly disciplinaryService: DisciplinaryService) {}

  // ========== COUNSELING ==========
  @Post('counseling')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a counseling session' })
  @ApiResponse({ status: 201, description: 'Counseling session created' })
  createCounselingSession(
    @Body() data: CreateCounselingSessionDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const counselorId = req.user?.sub ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.disciplinaryService.createCounselingSession({
      ...data,
      tenant_id: tenantId,
      counselor_id: counselorId,
    });
  }

  @Get('counseling')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List counseling sessions' })
  @ApiResponse({ status: 200, description: 'List of counseling sessions' })
  findCounselingSessions(
    @Req() req: Request,
    @Query('studentId') studentId?: string,
    @Query('counselorId') counselorId?: string,
    @Query('type') type?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.findCounselingSessions(tenantId, {
      studentId,
      counselorId,
      type,
      fromDate: fromDate ? new Date(fromDate) : undefined,
      toDate: toDate ? new Date(toDate) : undefined,
    });
  }

  @Patch('counseling/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update a counseling session' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Counseling session updated' })
  updateCounselingSession(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateCounselingSessionDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.updateCounselingSession(id, tenantId, data);
  }

  // ========== SUMMARIES & STATS ==========
  @Get('students/:studentId/summary')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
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
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get disciplinary statistics' })
  @ApiResponse({ status: 200, description: 'Disciplinary statistics' })
  getStats(
    @Req() req: Request,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const dateRange =
      fromDate && toDate
        ? { from: new Date(fromDate), to: new Date(toDate) }
        : undefined;
    return this.disciplinaryService.getDisciplinaryStats(tenantId, dateRange);
  }
}
