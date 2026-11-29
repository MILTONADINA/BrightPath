import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles } from '../../auth/roles.decorator';
import { DISCIPLINE_MANAGE_ROLES } from '../disciplinary-access';
import { AssignInvestigatorDto } from '../dto/conduct-investigation.dto';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import { ConductInvestigationService } from './conduct-investigation.service';
import { CONDUCT_MUTATION_THROTTLE } from './conduct-throttle';
import { ConductCommandReceiptView } from '../dto/conduct-response.dto';

/**
 * FR-009 / FR-020: assigns an investigator to a conduct case. Tenant-scoped; the
 * assigner is the authenticated actor and the investigator needs a clear check.
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConductInvestigationController {
  constructor(private readonly investigations: ConductInvestigationService) {}

  @Post('conduct/cases/:id/investigations')
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Assign a conflict-checked investigator to a case' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: ConductCommandReceiptView,
    description: 'Investigator assigned or replayed',
  })
  @ApiResponse({ status: 404, description: 'Case or person not found' })
  @ApiResponse({
    status: 409,
    description: 'intent_id reused for another assignment',
  })
  @ApiResponse({
    status: 422,
    description:
      'No clear investigator conflict check (CONFLICT_UNDECLARED or CONFLICT_DECLARED)',
  })
  assign(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignInvestigatorDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.investigations.assign(tenantId, actorId, id, dto);
  }
}
