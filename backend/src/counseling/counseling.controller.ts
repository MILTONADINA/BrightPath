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
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  CounselingOperation,
  CounselingProfileGuard,
} from './counseling-profile.guard';
import { AuditService } from '../audit/audit.service';
import { COUNSELING_ROLES, auditCounseling } from './counseling.access';
import { CounselingSessionListQueryDto } from './dto/counseling-page-query.dto';

/** Core counseling-session CRUD. Reads/aggregates live in the queries controller. */
@ApiTags('Counseling')
@ApiBearerAuth('supabase-jwt')
@Controller('counseling')
@CounselingOperation('counseling.sessions')
@UseGuards(SupabaseGuard, CounselingProfileGuard, RolesGuard)
@UseFilters(CounselingDenialAuditFilter)
export class CounselingController {
  constructor(
    private readonly service: CounselingSessionsService,
    private readonly auditService: AuditService,
  ) {}

  private tenantOrThrow(req: RoleScopedRequest): string {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Missing tenant context');
    return tenantId;
  }

  @Post('sessions')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'Schedule / record a counseling session' })
  create(
    @Body() dto: CounselingCreateSessionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = this.tenantOrThrow(req);
    auditCounseling(this.auditService, req, 'CREATE', 'create');
    return this.service.create(tenantId, req.organizationScope, dto);
  }

  @Get('sessions')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'List counseling sessions (filterable)' })
  findAll(
    @Req() req: RoleScopedRequest,
    @Query()
    query: CounselingSessionListQueryDto = new CounselingSessionListQueryDto(),
  ) {
    const tenantId = this.tenantOrThrow(req);
    auditCounseling(this.auditService, req, 'READ', 'list');
    return this.service.findAll(tenantId, req.organizationScope, query);
  }

  @Patch('sessions/:id')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'Update a counseling session' })
  @ApiParam({ name: 'id', description: 'Session UUID' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CounselingUpdateSessionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = this.tenantOrThrow(req);
    auditCounseling(this.auditService, req, 'UPDATE', 'update', id);
    return this.service.update(tenantId, id, dto);
  }
}
