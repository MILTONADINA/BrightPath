import {
  Controller,
  Post,
  Body,
  Param,
  Req,
  UseFilters,
  UseGuards,
  ParseUUIDPipe,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { Request } from 'express';
import { CounselingSessionActionsService } from './counseling-session-actions.service';
import {
  CompleteSessionDto,
  CounselingCancelSessionDto,
  FollowUpDto,
  AddSessionNoteDto,
} from './dto/session-action.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CounselingDenialAuditFilter } from './counseling-denial-audit.filter';
import { RolesGuard } from '../auth/roles.guard';
import {
  CounselingOperation,
  CounselingProfileGuard,
} from './counseling-profile.guard';
import { Roles } from '../auth/roles.decorator';
import { AuditService } from '../audit/audit.service';
import { COUNSELING_ROLES, auditCounseling } from './counseling.access';

@ApiTags('Counseling')
@ApiBearerAuth('supabase-jwt')
@Controller('counseling/sessions')
@CounselingOperation('counseling.session-actions')
@UseGuards(SupabaseGuard, CounselingProfileGuard, RolesGuard)
@UseFilters(CounselingDenialAuditFilter)
export class CounselingActionsController {
  constructor(
    private readonly service: CounselingSessionActionsService,
    private readonly auditService: AuditService,
  ) {}

  private tenantOrThrow(req: Request): string {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Missing tenant context');
    return tenantId;
  }

  private audit(req: Request, id: string, scope: string): void {
    auditCounseling(this.auditService, req, 'UPDATE', scope, id);
  }

  @Post(':id/complete')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'Mark a session completed' })
  @ApiParam({ name: 'id', description: 'Session UUID' })
  complete(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CompleteSessionDto,
    @Req() req: Request,
  ) {
    const tenantId = this.tenantOrThrow(req);
    this.audit(req, id, 'complete');
    return this.service.complete(tenantId, id, dto);
  }

  @Post(':id/cancel')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'Cancel a session' })
  @ApiParam({ name: 'id', description: 'Session UUID' })
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() _dto: CounselingCancelSessionDto,
    @Req() req: Request,
  ) {
    const tenantId = this.tenantOrThrow(req);
    this.audit(req, id, 'cancel');
    return this.service.cancel(tenantId, id);
  }

  @Post(':id/notes')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'Append a note to a session' })
  @ApiParam({ name: 'id', description: 'Session UUID', format: 'uuid' })
  addNote(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddSessionNoteDto,
    @Req() req: Request,
  ) {
    const tenantId = this.tenantOrThrow(req);
    auditCounseling(this.auditService, req, 'CREATE', 'note', id);
    return this.service.addNote(tenantId, id, dto);
  }

  @Post(':id/follow-up')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'Schedule a follow-up for a session' })
  @ApiParam({ name: 'id', description: 'Session UUID' })
  followUp(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: FollowUpDto,
    @Req() req: Request,
  ) {
    const tenantId = this.tenantOrThrow(req);
    this.audit(req, id, 'follow-up');
    return this.service.scheduleFollowUp(tenantId, id, dto.followUpDate);
  }
}
