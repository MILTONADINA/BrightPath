import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request as ExpressRequest } from 'express';
import { SecuritySchoolScoped } from './security-school-selection.guard';
import {
  RequireSecurityCapability,
  SecurityOperationsCapabilityGuard,
} from './security-operations-capability.guard';
import { SecurityActorService } from './security-actor.service';
import { SecurityVisitorEntriesService } from './security-visitor-entries.service';
import {
  SecurityOpsCursorQueryDto,
  SecurityOpsVisitorCorrectionDto,
  SecurityOpsVisitorEntryCreateDto,
  SecurityOpsVisitorExitDto,
} from './dto/security-operations.dto';
import {
  SecurityVisitorEntryPage,
  SecurityVisitorEntryView,
} from './dto/security-operations-response.dto';

/**
 * Purpose-limited visitor register (US-33.1). Gated by
 * `security.visitor.record` only: a round, incident or work-order capability
 * never opens it (FR-007). Online-only; not an emergency or access control
 * (FR-009). Not admitted by FIRST_SCHOOL_PORTAL_V1: the release-admission
 * containment and the deny-by-default grant source both refuse it today.
 */
@ApiTags('SecurityOps')
@ApiBearerAuth('supabase-jwt')
@Controller('security-ops/visitor-entries')
@SecuritySchoolScoped(SecurityOperationsCapabilityGuard)
export class SecurityOperationsController {
  constructor(
    private readonly actors: SecurityActorService,
    private readonly visitors: SecurityVisitorEntriesService,
  ) {}

  @Post()
  @RequireSecurityCapability('security.visitor.record')
  @ApiOperation({
    summary:
      'Register a purpose-limited visitor entry (records the staff procedure; grants no access)',
  })
  @ApiResponse({
    status: 201,
    type: SecurityVisitorEntryView,
    description: 'Entry recorded or replayed',
  })
  @ApiResponse({
    status: 409,
    description: 'Procedure unconfigured or intent reused',
  })
  @ApiResponse({
    status: 422,
    description: 'Identity does not match the procedure',
  })
  async register(
    @Body() dto: SecurityOpsVisitorEntryCreateDto,
    @Request() req: ExpressRequest,
  ) {
    return this.visitors.register(await this.actors.resolve(req.user), dto);
  }

  @Post(':id/exit')
  @HttpCode(200)
  @RequireSecurityCapability('security.visitor.record')
  @ApiOperation({ summary: 'Record a visitor departure (idempotent)' })
  @ApiResponse({
    status: 200,
    type: SecurityVisitorEntryView,
    description: 'Departure recorded or already recorded',
  })
  @ApiResponse({ status: 404, description: 'Not found in your school' })
  async exit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SecurityOpsVisitorExitDto,
    @Request() req: ExpressRequest,
  ) {
    return this.visitors.exit(await this.actors.resolve(req.user), id, dto);
  }

  @Post(':id/corrections')
  @RequireSecurityCapability('security.visitor.record')
  @ApiOperation({
    summary: 'Append a reasoned correction (the original entry is kept)',
  })
  @ApiResponse({
    status: 201,
    type: SecurityVisitorEntryView,
    description: 'Correction appended or replayed',
  })
  @ApiResponse({ status: 404, description: 'Not found in your school' })
  async correct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SecurityOpsVisitorCorrectionDto,
    @Request() req: ExpressRequest,
  ) {
    return this.visitors.correct(await this.actors.resolve(req.user), id, dto);
  }

  @Get()
  @RequireSecurityCapability('security.visitor.record')
  @ApiOperation({ summary: "List visitor entries for the caller's school" })
  @ApiResponse({
    status: 200,
    type: SecurityVisitorEntryPage,
    description: 'Keyset page (at most 100)',
  })
  async list(
    @Query() query: SecurityOpsCursorQueryDto,
    @Request() req: ExpressRequest,
  ) {
    return this.visitors.list(await this.actors.resolve(req.user), query);
  }
}
