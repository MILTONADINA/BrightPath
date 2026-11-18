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
  CreateSanctionDto,
  DisciplinarySanctionsQueryDto,
  UpdateSanctionDto,
  CompleteSanctionDto,
} from './dto/disciplinary.dto';
import { disciplineActorOf } from './disciplinary-sanction-update.helper';
import {
  CONDUCT_MUTATION_THROTTLE,
  CONDUCT_READ_THROTTLE,
} from './conduct/conduct-throttle';
import { runConductGate } from './conduct/conduct-intake.helper';
import { assertNoAutomaticEffect } from './conduct/conduct-no-automation.policy';
import { assertApproverSeparate } from './conduct/conduct-sanction-gate';

/** Sanctions (FR-020 school-leaf scoped; FR-003 no client status). */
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
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @ApiOperation({ summary: 'Create a sanction' })
  @ApiResponse({ status: 201, description: 'Sanction created' })
  createSanction(@Body() data: CreateSanctionDto, @Req() req: Request) {
    const actor = disciplineActorOf(req);
    // FR-016: a sanction is a conduct effect and may only be applied by a named
    // human carrying an approval reference; no category, history or model can.
    const {
      approval_reference: approvalReference,
      approver_user_id: approverId,
      ...sanction
    } = data;
    runConductGate(() =>
      assertNoAutomaticEffect({
        effect: 'sanction',
        initiatedBy: 'human',
        humanApprovalId: approvalReference,
      }),
    );
    // US-60.5 / FR-012: the approver is a different named human from the executor.
    runConductGate(() => assertApproverSeparate(actor.actorId, approverId));
    // FR-016 / US-60.5: the approval reference and approver are stored with the sanction.
    // FR-020: tenant, executor and status are server-derived, never the body.
    return this.disciplinaryService.createSanction(actor, sanction, {
      approvalReference,
      approverId,
    });
  }

  @Get('sanctions')
  @Roles(...DISCIPLINE_READ_ROLES)
  @Throttle(CONDUCT_READ_THROTTLE)
  @ApiOperation({ summary: 'List sanctions' })
  @ApiResponse({ status: 200, description: 'List of sanctions' })
  findSanctions(
    @Req() req: Request,
    @Query() query: DisciplinarySanctionsQueryDto = {},
  ) {
    return this.disciplinaryService.findSanctions(disciplineActorOf(req), {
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
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @ApiOperation({ summary: 'Update a sanction' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Sanction updated' })
  updateSanction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateSanctionDto,
    @Req() req: Request,
  ) {
    return this.disciplinaryService.updateSanction(
      id,
      disciplineActorOf(req),
      data,
    );
  }

  @Post('sanctions/:id/complete')
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @ApiOperation({ summary: 'Complete a sanction (its execution)' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Sanction completed' })
  @ApiResponse({
    status: 403,
    description: 'Executor declared a conflict, or executed own finding',
  })
  @ApiResponse({ status: 422, description: 'Executor has no conflict check' })
  completeSanction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: CompleteSanctionDto,
    @Req() req: Request,
  ) {
    // The executor is the authenticated actor (FR-012).
    return this.disciplinaryService.completeSanction(
      id,
      disciplineActorOf(req),
      data.notes,
    );
  }
}
