import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { Request as ExpressRequest } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import { isImpersonatedRequest } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  GuardRoundRecorded,
  GuardRoundSchoolList,
} from './dto/security-guard-rounds.dto';
import { CreateSecurityRoundDto } from './dto/security-ops.dto';
import { SecurityGuardRoundsService } from './security-guard-rounds.service';

/**
 * Guard rounds for a person whose only authority is a stored
 * `security.round.record` grant, at one school or several (feature 33). The
 * service admits by that grant; a support session is refused here.
 */
@ApiTags('SecurityOps')
@ApiBearerAuth('supabase-jwt')
@Controller('security-ops/guard-rounds')
@UseGuards(SupabaseGuard)
export class SecurityGuardRoundsController {
  constructor(private readonly rounds: SecurityGuardRoundsService) {}

  @Get('schools')
  @ApiOperation({ summary: 'Schools where the caller may record a round' })
  @ProjectedResponse(GuardRoundSchoolList)
  schools(@Request() req: ExpressRequest) {
    const { tenantId, userId } = actor(req);
    return this.rounds.schools(tenantId, userId);
  }

  @Post('schools/:schoolId')
  // Replayed by the service's own intent, after the live authority read.
  @SkipIdempotency()
  @ApiOperation({ summary: 'Record a guard round for a school' })
  @ApiParam({ name: 'schoolId', format: 'uuid' })
  @ProjectedResponse(GuardRoundRecorded, { created: true })
  record(
    @Param('schoolId', ParseUUIDPipe) schoolId: string,
    @Body() dto: CreateSecurityRoundDto,
    @Request() req: ExpressRequest,
  ) {
    const { tenantId, userId, sessionId } = actor(req);
    return this.rounds.record(tenantId, userId, schoolId, dto, sessionId);
  }
}

function actor(req: ExpressRequest) {
  const user = req.user as
    { sub?: string; tenant_id?: string; sessionId?: string } | undefined;
  if (!user?.sub || !user.tenant_id || isImpersonatedRequest(req))
    throw new ForbiddenException({ code: 'SECURITY.SCOPE.SCHOOL_REQUIRED' });
  return {
    tenantId: user.tenant_id,
    userId: user.sub,
    sessionId: user.sessionId,
  };
}
