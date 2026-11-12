import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiCreatedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CounselingActor, counselingActor } from './counseling-actor';
import { CounselingDenialAuditFilter } from './counseling-denial-audit.filter';
import { CounselingIdempotencyGuard } from './counseling-idempotency.guard';
import {
  CounselingOperation,
  CounselingProfileGuard,
} from './counseling-profile.guard';
import { CounselingSafetyActionService } from './counseling-safety-action.service';
import { SafetyActionDto, SafetyActionRecordDto } from './dto/support-plan.dto';

/**
 * Safety action route (FR-006). Authority is the safety capability plus a current
 * assignment. Share withdrawal never suppresses this route. The profile guard
 * answers 404 first (FR-009).
 */
@ApiTags('Counseling')
@ApiBearerAuth('supabase-jwt')
@Controller('counseling/cases/:caseId/safety-actions')
@CounselingOperation('counseling.safety-actions')
@UseGuards(SupabaseGuard, CounselingProfileGuard, RolesGuard)
@UseFilters(CounselingDenialAuditFilter)
export class CounselingSafetyActionController {
  constructor(private readonly service: CounselingSafetyActionService) {}

  @Post()
  @SkipRoles()
  @UseGuards(CounselingIdempotencyGuard)
  @Throttle({ long: { limit: 60, ttl: 60000 } })
  @ApiOperation({ summary: 'Record an authorized safety action' })
  @ApiParam({ name: 'caseId', format: 'uuid' })
  @ApiCreatedResponse({ type: SafetyActionRecordDto })
  record(
    @Param('caseId', ParseUUIDPipe) caseId: string,
    @Body() dto: SafetyActionDto,
    @Req() req: RoleScopedRequest,
  ): Promise<SafetyActionRecordDto> {
    const actor: CounselingActor = counselingActor(req);
    return this.service.record(actor, caseId, dto);
  }
}
