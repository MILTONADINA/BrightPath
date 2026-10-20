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
import { Request } from 'express';
import { DisciplinaryService } from './disciplinary.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  DISCIPLINE_MANAGE_ROLES,
  DISCIPLINE_READ_ROLES,
} from './disciplinary-access';
import {
  CreateSanctionDto,
  DisciplinarySanctionsQueryDto,
  UpdateSanctionDto,
  CompleteSanctionDto,
} from './dto/disciplinary.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * Disciplinary Sanctions Controller (split from DisciplinaryHearingsController)
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class DisciplinarySanctionsController {
  constructor(private readonly disciplinaryService: DisciplinaryService) {}

  @Post('sanctions')
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Create a sanction' })
  @ApiResponse({ status: 201, description: 'Sanction created' })
  createSanction(@Body() data: CreateSanctionDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const imposedBy = requireActorId(req.user?.sub);
    return this.disciplinaryService.createSanction({
      ...data,
      tenant_id: tenantId,
      imposed_by: imposedBy,
    });
  }

  @Get('sanctions')
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({ summary: 'List sanctions' })
  @ApiResponse({ status: 200, description: 'List of sanctions' })
  findSanctions(
    @Req() req: Request,
    @Query() query: DisciplinarySanctionsQueryDto = {},
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.disciplinaryService.findSanctions(tenantId, {
      studentId: query.studentId,
      incidentId: query.incidentId,
      type: query.type,
      status: query.status,
      active: query.active ?? false,
      ...(query.page !== undefined ? { page: query.page } : {}),
      ...(query.limit !== undefined ? { limit: query.limit } : {}),
    });
  }

  @Patch('sanctions/:id')
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Update a sanction' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Sanction updated' })
  updateSanction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateSanctionDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.disciplinaryService.updateSanction(id, tenantId, data);
  }

  @Post('sanctions/:id/complete')
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Complete a sanction' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Sanction completed' })
  completeSanction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: CompleteSanctionDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.disciplinaryService.completeSanction(id, tenantId, data.notes);
  }
}
