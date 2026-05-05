import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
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
import {
  CreateAlumniDto,
  UpdateAlumniDto,
  ConvertToAlumniDto,
  CreateContributionDto,
} from './dto/alumni.dto';

@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@Controller('alumni')
@UseGuards(SupabaseGuard, RolesGuard)
export class AlumniController {
  constructor(private readonly alumniService: AlumniService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create an alumni record' })
  @ApiResponse({ status: 201, description: 'Alumni record created' })
  createAlumni(@Body() data: CreateAlumniDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.alumniService.createAlumni({ ...data, tenant_id: tenantId });
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List all alumni' })
  @ApiResponse({ status: 200, description: 'List of alumni' })
  findAllAlumni(
    @Req() req: Request,
    @Query('graduationYear') graduationYear?: string,
    @Query('search') search?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.findAllAlumni(tenantId, {
      graduationYear: graduationYear ? parseInt(graduationYear) : undefined,
      search,
    });
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get alumni by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Alumni details' })
  findAlumni(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.findAlumniById(id, tenantId);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update an alumni record' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Alumni record updated' })
  updateAlumni(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateAlumniDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.updateAlumni(id, tenantId, data);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an alumni record' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Alumni record deleted' })
  deleteAlumni(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.deleteAlumni(id, tenantId);
  }
  @Post('convert/:studentId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Convert a student to alumni' })
  @ApiParam({ name: 'studentId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Student converted to alumni' })
  convertToAlumni(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() data: ConvertToAlumniDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.convertToAlumni(
      studentId,
      tenantId,
      data.graduationYear,
    );
  }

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
