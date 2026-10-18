import {
  Controller,
  Post,
  Patch,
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
  CreateActionDto,
  UpdateActionDto,
  CompleteActionDto,
} from './dto/disciplinary.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * Disciplinary Actions Controller (split from DisciplinaryController)
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class DisciplinaryActionsController {
  constructor(private readonly disciplinaryService: DisciplinaryService) {}

  @Post('actions')
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({ summary: 'Create a discipline action' })
  @ApiResponse({ status: 201, description: 'Action created' })
  createAction(@Body() data: CreateActionDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const assignedBy = requireActorId(req.user?.sub);
    return this.disciplinaryService.createAction({
      ...data,
      tenant_id: tenantId,
      assigned_by: assignedBy,
    });
  }

  @Patch('actions/:id')
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Update a discipline action' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Action updated' })
  updateAction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateActionDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.disciplinaryService.updateAction(id, tenantId, data);
  }

  @Post('actions/:id/complete')
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({ summary: 'Mark a discipline action as complete' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Action completed' })
  completeAction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: CompleteActionDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.disciplinaryService.completeAction(id, tenantId, data.notes);
  }
}
