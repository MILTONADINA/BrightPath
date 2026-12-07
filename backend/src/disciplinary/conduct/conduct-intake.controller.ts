import { Body, Controller, Post, Req, Res, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles } from '../../auth/roles.decorator';
import { DISCIPLINE_READ_ROLES } from '../disciplinary-access';
import { CreateConductAllegationDto } from '../dto/conduct-allegation.dto';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import { ConductIntakeService } from './conduct-intake.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RateLimitService } from '../../cache/rate-limit.service';
import {
  CONDUCT_INTAKE_THROTTLE,
  assertConductSchoolIntakeBudget,
} from './conduct-throttle';
import { ConductAllegationIntakeView } from '../dto/conduct-response.dto';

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
  constructor(
    private readonly intake: ConductIntakeService,
    private readonly prisma: PrismaService,
    private readonly rateLimit: RateLimitService,
  ) {}

  @Post()
  @Throttle(CONDUCT_INTAKE_THROTTLE)
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({
    summary: 'Record a conduct allegation (intake, never a finding)',
  })
  @ApiResponse({
    status: 201,
    type: ConductAllegationIntakeView,
    description: 'Allegation recorded or replayed',
  })
  @ApiResponse({
    status: 409,
    description: 'intent_id reused for another request',
  })
  @ApiResponse({
    status: 422,
    description: 'A conduct gate refused the intake',
  })
  @ApiResponse({
    status: 429,
    description: 'Intake limit (principal or school); see Retry-After',
  })
  async recordAllegation(
    @Body() dto: CreateConductAllegationDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    // 200 per 24 h per school, metered before any effect.
    await assertConductSchoolIntakeBudget(
      this.prisma,
      this.rateLimit,
      res,
      tenantId,
      actorId,
      dto.student_id,
    );
    return this.intake.recordAllegation(tenantId, actorId, dto);
  }
}
