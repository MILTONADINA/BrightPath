import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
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
import { RecordConflictCheckDto } from '../dto/conduct-conflict-check.dto';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import { ConductConflictCheckService } from './conduct-conflict-check.service';
import { CONDUCT_MUTATION_THROTTLE } from './conduct-throttle';
import { ConductCommandReceiptView } from '../dto/conduct-response.dto';

/**
 * FR-009 / FR-013: records conflict-register checks that gate investigator,
 * decision-maker, appeal-reviewer and executor assignments. Tenant-scoped; the
 * checker is the authenticated actor.
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConductConflictCheckController {
  constructor(private readonly checks: ConductConflictCheckService) {}

  @Post('conduct/conflict-checks')
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Record a conduct conflict-register check' })
  @ApiResponse({
    status: 201,
    type: ConductCommandReceiptView,
    description: 'Conflict check recorded or replayed',
  })
  @ApiResponse({ status: 404, description: 'Case or person not found' })
  @ApiResponse({
    status: 409,
    description: 'intent_id reused for another check',
  })
  record(@Body() dto: RecordConflictCheckDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.checks.record(tenantId, actorId, dto);
  }
}
