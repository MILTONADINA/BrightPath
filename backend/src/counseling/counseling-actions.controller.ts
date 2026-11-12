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
import type { RoleScopedRequest } from '../auth/roles.guard';
import { CounselingSessionActionsService } from './counseling-session-actions.service';
import {
  CompleteSessionDto,
  CounselingCancelSessionDto,
  FollowUpDto,
  AddSessionNoteDto,
} from './dto/session-action.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CounselingDenialAuditFilter } from './counseling-denial-audit.filter';
import {
  CounselingOperation,
  CounselingProfileGuard,
} from './counseling-profile.guard';
import {
  CounselingCapabilityGuard,
  RequiresCounselingCapability,
} from './counseling-capability.guard';
import { COUNSELING_CAPABILITY } from './counseling-capability.service';
import { CounselingLegacyAccessService } from './counseling-legacy-access.service';
import { AuditService } from '../audit/audit.service';
import { auditCounseling } from './counseling.access';
import { counselingActor } from './counseling-actor';

@ApiTags('Counseling')
@ApiBearerAuth('supabase-jwt')
@Controller('counseling/sessions')
@CounselingOperation('counseling.session-actions')
@UseGuards(SupabaseGuard, CounselingProfileGuard, CounselingCapabilityGuard)
@UseFilters(CounselingDenialAuditFilter)
export class CounselingActionsController {
  constructor(
    private readonly service: CounselingSessionActionsService,
    private readonly auditService: AuditService,
    private readonly access: CounselingLegacyAccessService,
  ) {}

  private tenantOrThrow(req: Request): string {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Missing tenant context');
    return tenantId;
  }

  /** The session must be assigned to the caller before any lifecycle write. */
  private own(req: Request, tenantId: string, id: string): Promise<void> {
    const { actorId } = counselingActor(req);
    return this.access.requireOwnSession(
      tenantId,
      (req as RoleScopedRequest).organizationScope,
      actorId,
      id,
    );
  }

  private audit(req: Request, id: string, scope: string): void {
    auditCounseling(this.auditService, req, 'UPDATE', scope, id);
  }

  @Post(':id/complete')
  @RequiresCounselingCapability(COUNSELING_CAPABILITY.SESSION_WRITE)
  @ApiOperation({ summary: 'Mark a session completed' })
  @ApiParam({ name: 'id', description: 'Session UUID' })
  complete(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CompleteSessionDto,
    @Req() req: Request,
  ) {
    const tenantId = this.tenantOrThrow(req);
    return this.own(req, tenantId, id).then(() => {
      this.audit(req, id, 'complete');
      return this.service.complete(tenantId, id, dto);
    });
  }

  @Post(':id/cancel')
  @RequiresCounselingCapability(COUNSELING_CAPABILITY.SESSION_WRITE)
  @ApiOperation({ summary: 'Cancel a session' })
  @ApiParam({ name: 'id', description: 'Session UUID' })
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() _dto: CounselingCancelSessionDto,
    @Req() req: Request,
  ) {
    const tenantId = this.tenantOrThrow(req);
    return this.own(req, tenantId, id).then(() => {
      this.audit(req, id, 'cancel');
      return this.service.cancel(tenantId, id);
    });
  }

  @Post(':id/notes')
  @RequiresCounselingCapability(COUNSELING_CAPABILITY.SESSION_WRITE)
  @ApiOperation({ summary: 'Append a note to a session' })
  @ApiParam({ name: 'id', description: 'Session UUID', format: 'uuid' })
  addNote(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddSessionNoteDto,
    @Req() req: Request,
  ) {
    const tenantId = this.tenantOrThrow(req);
    return this.own(req, tenantId, id).then(() => {
      auditCounseling(this.auditService, req, 'CREATE', 'note', id);
      return this.service.addNote(tenantId, id, dto);
    });
  }

  @Post(':id/follow-up')
  @RequiresCounselingCapability(COUNSELING_CAPABILITY.SESSION_WRITE)
  @ApiOperation({ summary: 'Schedule a follow-up for a session' })
  @ApiParam({ name: 'id', description: 'Session UUID' })
  followUp(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: FollowUpDto,
    @Req() req: Request,
  ) {
    const tenantId = this.tenantOrThrow(req);
    return this.own(req, tenantId, id).then(() => {
      this.audit(req, id, 'follow-up');
      return this.service.scheduleFollowUp(tenantId, id, dto.followUpDate);
    });
  }
}
