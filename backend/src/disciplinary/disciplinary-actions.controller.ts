import {
  Controller,
  Post,
  Patch,
  Body,
  Param,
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
  CreateActionDto,
  UpdateActionDto,
  CompleteActionDto,
} from './dto/disciplinary.dto';

/**
 * Disciplinary Actions Controller (split from DisciplinaryController)
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class DisciplinaryActionsController {
  constructor(private readonly disciplinaryService: DisciplinaryService) {}

  @Post('actions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a discipline action' })
  @ApiResponse({ status: 201, description: 'Action created' })
  createAction(
    @Body() data: CreateActionDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const assignedBy = req.user?.sub ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.disciplinaryService.createAction({
      ...data,
      tenant_id: tenantId,
      assigned_by: assignedBy,
    });
  }

  @Patch('actions/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a discipline action' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Action updated' })
  updateAction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateActionDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.updateAction(id, tenantId, data);
  }

  @Post('actions/:id/complete')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Mark a discipline action as complete' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Action completed' })
  completeAction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: CompleteActionDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.completeAction(id, tenantId, data.notes);
  }
}
