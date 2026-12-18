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
import { DISCIPLINE_READ_ROLES } from '../disciplinary-access';
import { CreateDecisionSupportDto } from '../dto/conduct-decision-support.dto';
import { ConductDecisionSupportProposalView } from '../dto/conduct-response.dto';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import { ConductDecisionSupportService } from './conduct-decision-support.service';
import { CONDUCT_MUTATION_THROTTLE } from './conduct-throttle';

/**
 * FR-016: an explainable decision-support proposal for an incident. It is
 * visible to entitled reviewers only and decides nothing; no route applies a
 * suspension, expulsion, fine, grade change or external notification from it.
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConductDecisionSupportController {
  constructor(private readonly support: ConductDecisionSupportService) {}

  @Post('incidents/:id/decision-support')
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({
    summary: 'Build an explainable decision-support proposal (decides nothing)',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: ConductDecisionSupportProposalView,
    description: 'Proposal built; nothing persisted',
  })
  @ApiResponse({ status: 404, description: 'Incident not found' })
  @ApiResponse({
    status: 422,
    description:
      'Proposal refused (unexplained, unnamed, label or protected source)',
  })
  propose(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateDecisionSupportDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.support.propose(tenantId, actorId, id, dto);
  }
}
