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
import { RolesGuard } from '../auth/roles.guard';
import {
  CounselingOperation,
  CounselingProfileGuard,
} from './counseling-profile.guard';
import { Roles } from '../auth/roles.decorator';
import { AuditService } from '../audit/audit.service';
import { COUNSELING_ROLES, auditWelfare } from './counseling.access';
import { WelfareRecordsQueryDto } from './dto/welfare-records-query.dto';

@ApiTags('Counseling')
@ApiBearerAuth('supabase-jwt')
@Controller('counseling/welfare-records')
@CounselingOperation('counseling.welfare-records')
@UseGuards(SupabaseGuard, CounselingProfileGuard, RolesGuard)
@UseFilters(CounselingDenialAuditFilter)
export class WelfareRecordsController {
  constructor(
    private readonly service: WelfareRecordsService,
    private readonly auditService: AuditService,
  ) {}

  private tenantOrThrow(req: RoleScopedRequest): string {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Missing tenant context');
    return tenantId;
  }

  @Get()
  @Roles(...COUNSELING_ROLES)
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
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'Report a welfare concern' })
  create(@Body() dto: CreateWelfareRecordDto, @Req() req: RoleScopedRequest) {
    const tenantId = this.tenantOrThrow(req);
    auditWelfare(this.auditService, req, 'CREATE', 'create');
    return this.service.create(tenantId, req.organizationScope, dto);
  }

  @Patch(':id')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'Update a welfare case status' })
  @ApiParam({ name: 'id', description: 'Welfare record UUID' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWelfareRecordDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = this.tenantOrThrow(req);
    auditWelfare(this.auditService, req, 'UPDATE', 'status', id);
    return this.service.updateStatus(tenantId, id, dto);
  }
}
