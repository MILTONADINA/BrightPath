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
import { Throttle } from '@nestjs/throttler';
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
import { disciplineActorOf } from './disciplinary-sanction-update.helper';
import { CONDUCT_MUTATION_THROTTLE } from './conduct/conduct-throttle';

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
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @ApiOperation({ summary: 'Create a discipline action' })
  @ApiResponse({ status: 201, description: 'Action created' })
  @ApiResponse({ status: 404, description: 'Incident not found' })
  createAction(@Body() data: CreateActionDto, @Req() req: Request) {
    // FR-020: tenant and assigner are server-derived; the incident is scoped.
    return this.disciplinaryService.createAction(disciplineActorOf(req), data);
  }

  @Patch('actions/:id')
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @ApiOperation({ summary: 'Update a discipline action' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Action updated' })
  @ApiResponse({ status: 404, description: 'Action not found' })
  updateAction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateActionDto,
    @Req() req: Request,
  ) {
    return this.disciplinaryService.updateAction(
      id,
      disciplineActorOf(req),
      data,
    );
  }

  @Post('actions/:id/complete')
  @Roles(...DISCIPLINE_READ_ROLES)
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @ApiOperation({ summary: 'Mark a discipline action as complete' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Action completed' })
  @ApiResponse({ status: 404, description: 'Action not found' })
  completeAction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: CompleteActionDto,
    @Req() req: Request,
  ) {
    return this.disciplinaryService.completeAction(
      id,
      disciplineActorOf(req),
      data.notes,
    );
  }
}
