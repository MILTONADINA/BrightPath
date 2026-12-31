import { Controller, Get, Query, Request } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request as ExpressRequest } from 'express';
import { auditRefusedAuthority } from '../audit/integrity/denied-authority-fact.helper';
import { SecuritySchoolScoped } from './security-school-selection.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import {
  RoundOptionPage,
  RoundOptionsQueryDto,
} from './dto/security-round-options.dto';
import { SecurityActorService } from './security-actor.service';
import { SecurityRoundOptionsService } from './security-round-options.service';

/** J130: the officer and round pickers of the appointment screen. */
@ApiTags('SecurityOps')
@ApiBearerAuth('supabase-jwt')
@Controller('security-ops/round-appointment-options')
@SecuritySchoolScoped()
export class SecurityRoundOptionsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly actors: SecurityActorService,
    private readonly options: SecurityRoundOptionsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Officers or rounds a named approver picks from' })
  @ProjectedResponse(RoundOptionPage)
  @ApiResponse({ status: 403, description: 'Not a named approver' })
  async list(
    @Query() query: RoundOptionsQueryDto,
    @Request() req: ExpressRequest,
  ) {
    const actor = await this.actors.resolve(req.user);
    return auditRefusedAuthority(
      this.prisma,
      actor,
      'security.round.assignment_option.read',
      () => this.options.list(actor, query),
    );
  }
}
