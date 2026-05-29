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
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { TvetService } from './tvet.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
// prettier-ignore
import { CreateCompetencyUnitDto, UpdateCompetencyUnitDto, CompetencyUnitsQueryDto } from './dto/tvet.dto';

@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetController {
  constructor(private readonly tvetService: TvetService) {}

  // ========== COMPETENCY UNITS ==========
  @Post('competency-units')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a competency unit' })
  createCompetencyUnit(
    @Body() dto: CreateCompetencyUnitDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.tvetService.createCompetencyUnit({
      ...dto,
      tenant_id: tenantId,
    } as unknown as Prisma.competency_unitsUncheckedCreateInput);
  }

  @Get('competency-units')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List competency units' })
  findAllCompetencyUnits(
    @Req() req: Request,
    @Query() query: CompetencyUnitsQueryDto,
  ) {
    return this.tvetService.findAllCompetencyUnits(
      req.user?.tenant_id ?? '',
      query,
    );
  }

  @Get('competency-units/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get competency unit by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findCompetencyUnit(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    return this.tvetService.findCompetencyUnitById(
      id,
      req.user?.tenant_id ?? '',
    );
  }

  @Patch('competency-units/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a competency unit' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateCompetencyUnit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCompetencyUnitDto,
    @Req() req: Request,
  ) {
    return this.tvetService.updateCompetencyUnit(
      id,
      req.user?.tenant_id ?? '',
      dto as unknown as Prisma.competency_unitsUncheckedUpdateInput,
    );
  }

  @Delete('competency-units/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a competency unit' })
  @ApiParam({ name: 'id', format: 'uuid' })
  deleteCompetencyUnit(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    return this.tvetService.deleteCompetencyUnit(id, req.user?.tenant_id ?? '');
  }
}
