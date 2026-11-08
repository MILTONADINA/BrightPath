import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import { GRADE_WRITE_ROLES } from './grades-access';
import {
  CreateGradeRevisionDto,
  DecideGradeRevisionDto,
  GradeRevisionHistoryQueryDto,
} from './dto/grade-revision.dto';
import { GradesRevisionService } from './grades-revision.service';
import { GradesRevisionDecisionService } from './grades-revision-decision.service';
import {
  ApiGradeRevisionDecided,
  ApiGradeRevisionRequested,
  ApiGradeRevisionsListed,
} from './grades-revision-api.decorator';

/**
 * Grade correction and withdrawal (BP-GRADE-CORRECT-001, BP-GRADE-WITHDRAW-001).
 * Every mutation is a reasoned, audited, append-only revision; the approver role
 * is set by GRADE_REVISION_POLICY and the requester can never approve.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesRevisionController {
  constructor(
    private readonly revisions: GradesRevisionService,
    private readonly decisions: GradesRevisionDecisionService,
  ) {}

  @Post(':id/revisions')
  @Roles(...GRADE_WRITE_ROLES)
  @ApiOperation({
    summary:
      'Propose a reasoned correction or withdrawal of a published grade (PENDING until approved)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiGradeRevisionRequested()
  requestRevision(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateGradeRevisionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.revisions.requestRevision(
      id,
      tenantId,
      dto,
      req.user.sub,
      req.authorizedRoles ?? req.userRoles,
    );
  }

  @Get(':id/revisions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'List grade revisions, newest first (staff only; prior values stay visible as history)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiGradeRevisionsListed()
  listRevisions(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: GradeRevisionHistoryQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.revisions.listRevisions(id, tenantId, req.user.sub, query);
  }

  @Post(':id/revisions/:revisionId/decision')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Approve or reject a pending grade revision (approver other than the requester)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'revisionId', format: 'uuid' })
  @ApiGradeRevisionDecided()
  decideRevision(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('revisionId', ParseUUIDPipe) revisionId: string,
    @Body() dto: DecideGradeRevisionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.decisions.decide(
      id,
      revisionId,
      tenantId,
      req.user.sub,
      dto.decision,
    );
  }
}
