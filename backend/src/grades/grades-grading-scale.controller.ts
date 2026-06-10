import { Controller, Get, Post, Body, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { GradesGradingScaleService } from './grades-grading-scale.service';
import { GradeScaleBandDto } from './dto/grade-scale-band.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

/**
 * GradesGradingScaleController — exposes the tenant letter-grade scale at the
 * legacy top-level paths the portal uses (GET /grading/scale, POST
 * /grade-scale-settings). tenant_id is always derived from the caller's JWT.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller()
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesGradingScaleController {
  constructor(private readonly service: GradesGradingScaleService) {}

  @Get('grading/scale')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get the tenant letter-grade scale bands' })
  @ApiResponse({ status: 200, description: 'Grade scale bands' })
  getScale(@Req() req: Request) {
    return this.service.getScale(req.user?.tenant_id ?? '');
  }

  @Post('grade-scale-settings')
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Upsert a single grade band into the scale' })
  @ApiResponse({ status: 201, description: 'Grade band saved' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  upsertBand(@Body() dto: GradeScaleBandDto, @Req() req: Request) {
    return this.service.upsertBand(dto, req.user?.tenant_id ?? '');
  }
}
