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
import { RecordAllegationDecisionDto } from '../dto/conduct-allegation-decision.dto';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import { ConductAllegationDecisionService } from './conduct-allegation-decision.service';
import { CONDUCT_MUTATION_THROTTLE } from './conduct-throttle';
import { ConductCommandReceiptView } from '../dto/conduct-response.dto';

/**
 * FR-011 / US-60.4: one reasoned decision per allegation of a hearing. Finalizing
 * the hearing waits until every allegation has its own decision.
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConductAllegationDecisionController {
  constructor(private readonly decisions: ConductAllegationDecisionService) {}

  @Post('hearings/:id/allegation-decisions')
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Record a reasoned decision for one allegation' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: ConductCommandReceiptView,
    description: 'Decision recorded or replayed',
  })
  @ApiResponse({ status: 404, description: 'Hearing or allegation not found' })
  @ApiResponse({ status: 409, description: 'Hearing final, or intent reused' })
  @ApiResponse({
    status: 422,
    description: 'Policy missing, reasons missing or proof standard not met',
  })
  recordAllegationDecision(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordAllegationDecisionDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.decisions.record(tenantId, actorId, id, dto);
  }
}
