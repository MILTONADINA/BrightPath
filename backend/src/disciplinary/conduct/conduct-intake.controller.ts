import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles } from '../../auth/roles.decorator';
import { DISCIPLINE_READ_ROLES } from '../disciplinary-access';
import { CreateConductAllegationDto } from '../dto/conduct-allegation.dto';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import { ConductIntakeService } from './conduct-intake.service';

/**
 * FR-001 / FR-020: conduct intake. The body is validated strictly (unknown
 * fields such as tenant_id, status or finding are a 400) and the school leaf is
 * derived server-side from the student row.
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('disciplinary/allegations')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConductIntakeController {
  constructor(private readonly intake: ConductIntakeService) {}

  @Post()
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({
    summary: 'Record a conduct allegation (intake, never a finding)',
  })
  @ApiResponse({ status: 201, description: 'Allegation recorded or replayed' })
  @ApiResponse({
    status: 409,
    description: 'intent_id reused for another request',
  })
  @ApiResponse({
    status: 422,
    description: 'A conduct gate refused the intake',
  })
  recordAllegation(
    @Body() dto: CreateConductAllegationDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.intake.recordAllegation(tenantId, actorId, dto);
  }
}
