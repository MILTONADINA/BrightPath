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
import { runConductGate } from './conduct/conduct-intake.helper';
import { assertNoAutomaticEffect } from './conduct/conduct-no-automation.policy';
import { assertApproverSeparate } from './conduct/conduct-sanction-gate';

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
    runConductGate(() => assertApproverSeparate(imposedBy, approverId));
    // FR-016 / US-60.5: the approval reference and approver are stored with the sanction.
    return this.disciplinaryService.createSanction({
      ...sanction,
      approval_reference: approvalReference,
      approved_by: approverId,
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
    const tenantId = requireTenantId(req.user?.tenant_id);
    const executorId = requireActorId(req.user?.sub);
    return this.disciplinaryService.completeSanction(
      id,
      tenantId,
      executorId,
      data.notes,
    );
  }
}
