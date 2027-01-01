import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request as ExpressRequest } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { SecurityOpsCursorQueryDto } from './dto/security-operations.dto';
import {
  RoundChoicePage,
  RoundOfficerList,
} from './dto/security-round-pickers.dto';
import { SecurityActorService } from './security-actor.service';
import { SecurityRoundPickersService } from './security-round-pickers.service';

/** What the round-issue screen picks from (feature 33 FR-019). */
@ApiTags('SecurityOps')
@ApiBearerAuth('supabase-jwt')
@Controller('security-ops/round-appointments')
@UseGuards(SupabaseGuard)
export class SecurityRoundPickersController {
  constructor(
    private readonly actors: SecurityActorService,
    private readonly pickers: SecurityRoundPickersService,
  ) {}

  @Get('rounds')
  @ApiOperation({ summary: 'Rounds a named approver may pick from' })
  @ProjectedResponse(RoundChoicePage)
  async rounds(
    @Query() query: SecurityOpsCursorQueryDto,
    @Request() req: ExpressRequest,
  ) {
    return this.pickers.rounds(await this.actors.resolve(req.user), query);
  }

  @Get('officers')
  @ApiOperation({ summary: 'Guards of the school a round may be given to' })
  @ProjectedResponse(RoundOfficerList)
  async officers(@Request() req: ExpressRequest) {
    return this.pickers.officers(await this.actors.resolve(req.user));
  }
}
