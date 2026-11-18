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
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles } from '../../auth/roles.decorator';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import { DISCIPLINE_MANAGE_ROLES } from '../disciplinary-access';
import {
  ConductOutcomeObligationCreateDto,
  ConductOutcomeObligationDto,
} from '../dto/conduct-outcome-obligation.dto';
import { ConductOutcomeObligationService } from './conduct-outcome-obligation.service';
import { CONDUCT_MUTATION_THROTTLE } from './conduct-throttle';

/**
 * FR-007 / US-60.5: links a separate support obligation to an approved outcome
 * under its own approver. Fines are never accepted on conduct routes; the
 * financial kind is disabled and refused before any write.
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@Controller('disciplinary/conduct')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConductOutcomeObligationController {
  constructor(private readonly obligations: ConductOutcomeObligationService) {}

  @Post('outcomes/:id/obligations')
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @ApiOperation({
    summary: 'Link a separate support obligation to an approved outcome',
  })
  @ApiParam({
    name: 'id',
    type: 'string',
    format: 'uuid',
    description: 'Outcome (sanction) id',
  })
  @ApiCreatedResponse({ type: ConductOutcomeObligationDto })
  @ApiForbiddenResponse({
    description:
      'FINANCIAL_OBLIGATION_DISABLED, PURPOSE_NOT_GRANTED or APPROVER_NOT_SEPARATE',
  })
  @ApiNotFoundResponse({ description: 'Outcome not found' })
  @ApiConflictResponse({
    description:
      'OUTCOME_NOT_APPROVED, DUPLICATE_INTENT_DIFFERENT_BODY or OBLIGATION_ALREADY_LINKED',
  })
  @ApiUnprocessableEntityResponse({ description: 'SUPPORT_RECORD_MISMATCH' })
  @ApiResponse({ status: 429, description: 'Conduct mutation throttle' })
  linkObligation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConductOutcomeObligationCreateDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.obligations.linkObligation(tenantId, actorId, id, dto);
  }
}
