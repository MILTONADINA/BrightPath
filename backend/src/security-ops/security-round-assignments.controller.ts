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
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request as ExpressRequest } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { auditRefusedAuthority } from '../audit/integrity/denied-authority-fact.helper';
import { SecurityActorService } from './security-actor.service';
import { SecurityRoundAssignmentLifecycleService } from './security-round-assignment-lifecycle.service';
import { SecurityOpsCursorQueryDto } from './dto/security-operations.dto';
import {
  RoundAssignmentChange,
  RoundAssignmentCreateDto,
  RoundAssignmentIssued,
  RoundAssignmentPage,
  RoundAssignmentReassignDto,
  RoundAssignmentReassigned,
  RoundAssignmentRevokeDto,
} from './dto/security-governed.dto';
import { revocationView } from './security-governed-views.helper';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  issueCommand,
  revocationCommand,
} from './security-round-assignment-dto.helper';

/**
 * Round assignments under a school-named approver (feature 33 FR-019, FR-025).
 * No approver source is bound, so every route refuses until one is.
 */
@ApiTags('SecurityOps')
@ApiBearerAuth('supabase-jwt')
@Controller('security-ops/round-appointments')
@UseGuards(SupabaseGuard)
@SkipIdempotency() // each act replays from its own intent, after authority
export class SecurityRoundAssignmentsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly actors: SecurityActorService,
    private readonly assignments: SecurityRoundAssignmentLifecycleService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Assign an officer to a guard round' })
  @ProjectedResponse(RoundAssignmentIssued, { created: true })
  @ApiResponse({ status: 403, description: 'Not a named approver' })
  @ApiResponse({ status: 409, description: 'Reused id or officer' })
  @ApiResponse({ status: 503, description: 'Approver source not available' })
  async issue(
    @Body() dto: RoundAssignmentCreateDto,
    @Request() req: ExpressRequest,
  ) {
    const actor = await this.actors.resolve(req.user);
    const result = await auditRefusedAuthority(
      this.prisma,
      actor,
      'security.round.assignment.issue',
      () => this.assignments.issue(actor, issueCommand(dto)),
    );
    return { id: result.assignment.id, replayed: result.replayed };
  }

  @Post(':id/revoke')
  @HttpCode(200)
  @ApiOperation({ summary: 'Revoke an assignment (append-only)' })
  @ProjectedResponse(RoundAssignmentChange)
  @ApiResponse({ status: 403, description: 'Not a named approver' })
  @ApiResponse({ status: 404, description: 'Not found in your school' })
  async revoke(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RoundAssignmentRevokeDto,
    @Request() req: ExpressRequest,
  ) {
    const actor = await this.actors.resolve(req.user);
    return revocationView(
      await auditRefusedAuthority(
        this.prisma,
        actor,
        'security.round.assignment.revoke',
        () => this.assignments.revoke(actor, revocationCommand(id, dto)),
      ),
    );
  }

  @Post(':id/reassign')
  @HttpCode(200)
  @ApiOperation({ summary: 'Revoke and reassign in one transaction' })
  @ProjectedResponse(RoundAssignmentReassigned)
  @ApiResponse({ status: 403, description: 'Not a named approver' })
  @ApiResponse({ status: 404, description: 'Not found in your school' })
  async reassign(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RoundAssignmentReassignDto,
    @Request() req: ExpressRequest,
  ) {
    const actor = await this.actors.resolve(req.user);
    const result = await auditRefusedAuthority(
      this.prisma,
      actor,
      'security.round.assignment.reassign',
      () =>
        this.assignments.reassign(
          actor,
          revocationCommand(id, dto.revocation),
          issueCommand(dto.replacement),
        ),
    );
    return {
      revocation: revocationView(result.revocation),
      assignment: {
        id: result.assignment.assignment.id,
        replayed: result.assignment.replayed,
      },
    };
  }

  @Get()
  @ApiOperation({ summary: "Assignments of the caller's school for approvers" })
  @ProjectedResponse(RoundAssignmentPage)
  @ApiResponse({ status: 403, description: 'Not a named approver' })
  async list(
    @Query() query: SecurityOpsCursorQueryDto,
    @Request() req: ExpressRequest,
  ) {
    const actor = await this.actors.resolve(req.user);
    return auditRefusedAuthority(
      this.prisma,
      actor,
      'security.round.assignment.read',
      () => this.assignments.list(actor, query),
    );
  }
}
