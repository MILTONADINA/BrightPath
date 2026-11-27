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
import { WelfareRecordsService } from './welfare-records.service';
import { CreateWelfareRecordDto } from './dto/create-welfare-record.dto';
import { UpdateWelfareRecordDto } from './dto/update-welfare-record.dto';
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
import { auditWelfare } from './counseling.access';
import { counselingActor } from './counseling-actor';
import { WelfareRecordsQueryDto } from './dto/welfare-records-query.dto';

@ApiTags('Counseling')
@ApiBearerAuth('supabase-jwt')
@Controller('counseling/welfare-records')
@CounselingOperation('counseling.welfare-records')
@UseGuards(SupabaseGuard, CounselingProfileGuard, CounselingCapabilityGuard)
@UseFilters(CounselingDenialAuditFilter)
export class WelfareRecordsController {
  constructor(
    private readonly service: WelfareRecordsService,
    private readonly auditService: AuditService,
    private readonly access: CounselingLegacyAccessService,
  ) {}

  private tenantOrThrow(req: RoleScopedRequest): string {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Missing tenant context');
    return tenantId;
  }

  @Get()
  @RequiresCounselingCapability(COUNSELING_CAPABILITY.WELFARE_READ)
  @ApiOperation({ summary: 'List welfare cases for authorized schools' })
  findAll(
    @Req() req: RoleScopedRequest,
    @Query() query: WelfareRecordsQueryDto = new WelfareRecordsQueryDto(),
  ) {
    const tenantId = this.tenantOrThrow(req);
    auditWelfare(this.auditService, req, 'READ', 'list');
    return this.service.findAll(tenantId, req.organizationScope, query);
  }

  @Post()
  @RequiresCounselingCapability(COUNSELING_CAPABILITY.WELFARE_WRITE)
  @ApiOperation({ summary: 'Report a welfare concern' })
  create(@Body() dto: CreateWelfareRecordDto, @Req() req: RoleScopedRequest) {
    const tenantId = this.tenantOrThrow(req);
    auditWelfare(this.auditService, req, 'CREATE', 'create');
    return this.service.create(tenantId, req.organizationScope, dto);
  }

  @Patch(':id')
  @RequiresCounselingCapability(COUNSELING_CAPABILITY.WELFARE_WRITE)
  @ApiOperation({ summary: 'Update a welfare case status' })
  @ApiParam({ name: 'id', description: 'Welfare record UUID' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWelfareRecordDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = this.tenantOrThrow(req);
    const { actorId } = counselingActor(req);
    return this.access
      .requireWelfareInScope(tenantId, req.organizationScope, actorId, id)
      .then(() => {
        auditWelfare(this.auditService, req, 'UPDATE', 'status', id);
        return this.service.updateStatus(tenantId, id, dto);
      });
  }
}
