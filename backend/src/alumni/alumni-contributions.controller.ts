import {
  Controller,
  Get,
  Post,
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
import { AlumniService } from './alumni.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateContributionDto } from './dto/alumni.dto';

@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@Controller('alumni')
@UseGuards(SupabaseGuard, RolesGuard)
export class AlumniContributionsController {
  constructor(private readonly alumniService: AlumniService) {}

  @Post(':alumniId/contributions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Add a contribution from alumni' })
  @ApiParam({ name: 'alumniId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Contribution added' })
  addContribution(
    @Param('alumniId', ParseUUIDPipe) alumniId: string,
    @Body() data: CreateContributionDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.alumniService.addContribution({
      ...data,
      alumni_id: alumniId,
      tenant_id: tenantId,
    });
  }

  @Get('contributions/all')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List all contributions' })
  @ApiResponse({ status: 200, description: 'List of contributions' })
  findContributions(
    @Req() req: Request,
    @Query('alumniId') alumniId?: string,
    @Query('type') type?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.findContributions(tenantId, {
      alumniId,
      type,
      fromDate: fromDate ? new Date(fromDate) : undefined,
      toDate: toDate ? new Date(toDate) : undefined,
    });
  }

  @Get('stats/overview')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get alumni statistics' })
  @ApiResponse({ status: 200, description: 'Alumni statistics' })
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.getAlumniStats(tenantId);
  }
}
