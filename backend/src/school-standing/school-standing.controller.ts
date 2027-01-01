import { ReleasePendingRegistration } from '../common/decorators/release-pending-registration.decorator';
import {
  Controller,
  Get,
  Inject,
  NotFoundException,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { SchoolStandingDto } from './school-standing.dto';
import { SCHOOL_STANDING, SchoolStanding } from './school-standing.service';

const refusal = (code: string) =>
  new NotFoundException({ code, message: code });

/** INV-AUTHZ-555: the caller's own school only; no identifier is accepted. */
@ApiTags('Practice signup')
@ApiBearerAuth('supabase-jwt')
@UseGuards(SupabaseGuard)
@ReleasePendingRegistration()
@Controller('practice/school-standing')
export class SchoolStandingController {
  constructor(
    @Inject(SCHOOL_STANDING) private readonly standing: SchoolStanding,
  ) {}

  @Get()
  @ApiOperation({ summary: 'This school state and trial days left' })
  @ProjectedResponse(SchoolStandingDto)
  async read(@Req() req: Request): Promise<SchoolStandingDto> {
    if (!this.standing.active()) throw refusal('RELEASE.OPERATION.DISABLED');
    const tenantId = req.user?.tenant_id;
    const access = tenantId
      ? await this.standing.snapshot(req, tenantId)
      : null;
    if (!access) throw refusal('SCHOOL_STANDING_UNAVAILABLE');
    return {
      state: access.mode,
      daysLeft: access.daysLeft,
      trialEndsAt: access.trialEndsAt,
      mayWrite: access.mayWrite,
    };
  }
}
