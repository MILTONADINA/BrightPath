import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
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
import type { RoleScopedRequest } from '../auth/roles.guard';
import { CounselingSessionsService } from './counseling-sessions.service';
import { CounselingCreateSessionDto } from './dto/create-counseling-session.dto';
import { CounselingUpdateSessionDto } from './dto/update-counseling-session.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CounselingDenialAuditFilter } from './counseling-denial-audit.filter';
import {
  CounselingCapabilityGuard,
  RequiresCounselingCapability,
} from './counseling-capability.guard';
import { COUNSELING_CAPABILITY } from './counseling-capability.service';
import { CounselingLegacyAccessService } from './counseling-legacy-access.service';
import {
  CounselingOperation,
  CounselingProfileGuard,
} from './counseling-profile.guard';
import { AuditService } from '../audit/audit.service';
import { auditCounseling } from './counseling.access';
import { counselingActor } from './counseling-actor';
import { CounselingSessionListQueryDto } from './dto/counseling-page-query.dto';

/** Core counseling-session CRUD. Reads/aggregates live in the queries controller. */
@ApiTags('Counseling')
@ApiBearerAuth('supabase-jwt')
@Controller('counseling')
@CounselingOperation('counseling.sessions')
@UseGuards(SupabaseGuard, CounselingProfileGuard, CounselingCapabilityGuard)
@UseFilters(CounselingDenialAuditFilter)
export class CounselingController {
  constructor(
    private readonly service: CounselingSessionsService,
    private readonly auditService: AuditService,
    private readonly access: CounselingLegacyAccessService,
  ) {}

  private tenantOrThrow(req: RoleScopedRequest): string {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Missing tenant context');
    return tenantId;
  }

  @Post('sessions')
  @RequiresCounselingCapability(COUNSELING_CAPABILITY.SESSION_WRITE)
  @ApiOperation({ summary: 'Schedule / record a counseling session' })
  create(
    @Body() dto: CounselingCreateSessionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = this.tenantOrThrow(req);
    const { actorId } = counselingActor(req);
    return this.access
      .ownCounselor(tenantId, actorId, dto.counselor_id)
      .then((counselorId) => {
        auditCounseling(this.auditService, req, 'CREATE', 'create');
        return this.service.create(tenantId, req.organizationScope, {
          ...dto,
          counselor_id: counselorId,
        });
      });
  }

  @Get('sessions')
  @RequiresCounselingCapability(COUNSELING_CAPABILITY.SESSION_READ)
  @ApiOperation({ summary: 'List my counseling sessions (filterable)' })
  findAll(
    @Req() req: RoleScopedRequest,
    @Query()
    query: CounselingSessionListQueryDto = new CounselingSessionListQueryDto(),
  ) {
    const tenantId = this.tenantOrThrow(req);
    const { actorId } = counselingActor(req);
    return this.access
      .ownCounselor(tenantId, actorId, query.counselorId)
      .then((counselorId) => {
        auditCounseling(this.auditService, req, 'READ', 'list');
        return this.service.findAll(tenantId, req.organizationScope, {
          ...query,
          counselorId,
        });
      });
  }

  @Patch('sessions/:id')
  @RequiresCounselingCapability(COUNSELING_CAPABILITY.SESSION_WRITE)
  @ApiOperation({ summary: 'Update a counseling session' })
  @ApiParam({ name: 'id', description: 'Session UUID' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CounselingUpdateSessionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = this.tenantOrThrow(req);
    const { actorId } = counselingActor(req);
    return this.access
      .requireOwnSession(tenantId, req.organizationScope, actorId, id)
      .then(() =>
        dto.counselor_id
          ? this.access.ownCounselor(tenantId, actorId, dto.counselor_id)
          : undefined,
      )
      .then(() => {
        auditCounseling(this.auditService, req, 'UPDATE', 'update', id);
        return this.service.update(tenantId, id, dto);
      });
  }
}
