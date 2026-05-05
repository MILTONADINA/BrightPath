import {
  Controller,
  Post,
  Patch,
  Delete,
  Body,
  Param,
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
} from '@nestjs/swagger';
import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { AlumniService } from './alumni.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateEmploymentDto, UpdateEmploymentDto } from './dto/alumni.dto';

@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@Controller('alumni')
@UseGuards(SupabaseGuard, RolesGuard)
export class AlumniEmploymentController {
  constructor(private readonly alumniService: AlumniService) {}

  @Post(':alumniId/employment')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Add employment record for alumni' })
  @ApiParam({ name: 'alumniId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Employment record added' })
  addEmployment(
    @Param('alumniId', ParseUUIDPipe) alumniId: string,
    @Body() data: CreateEmploymentDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.addEmployment(tenantId, {
      ...data,
      alumni_id: alumniId,
    } as unknown as Prisma.alumni_employmentUncheckedCreateInput);
  }

  @Patch('employment/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update an employment record' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Employment record updated' })
  updateEmployment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateEmploymentDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.updateEmployment(id, tenantId, data);
  }

  @Delete('employment/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete an employment record' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Employment record deleted' })
  deleteEmployment(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.deleteEmployment(id, tenantId);
  }
}
