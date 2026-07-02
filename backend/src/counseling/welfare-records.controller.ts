import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { WelfareRecordsService } from './welfare-records.service';
import { CreateWelfareRecordDto } from './dto/create-welfare-record.dto';
import { UpdateWelfareRecordDto } from './dto/update-welfare-record.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuditService } from '../audit/audit.service';
import { COUNSELING_ROLES, auditWelfare } from './counseling.access';

@ApiTags('Counseling')
@ApiBearerAuth('supabase-jwt')
@Controller('counseling/welfare-records')
@UseGuards(SupabaseGuard, RolesGuard)
export class WelfareRecordsController {
  constructor(
    private readonly service: WelfareRecordsService,
    private readonly auditService: AuditService,
  ) {}

  private tenantOrThrow(req: Request): string {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Missing tenant context');
    return tenantId;
  }

  @Get()
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'List welfare cases for the tenant' })
  @ApiQuery({ name: 'studentId', required: false })
  findAll(
    @Req() req: Request,
    // Validate the optional filter as a UUID so a malformed value returns 400
    // instead of hitting the uuid column and throwing a Prisma 500.
    @Query('studentId', new ParseUUIDPipe({ optional: true }))
    studentId?: string,
  ) {
    const tenantId = this.tenantOrThrow(req);
    auditWelfare(this.auditService, req, 'READ', 'list');
    return this.service.findAll(tenantId, studentId);
  }

  @Post()
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'Report a welfare concern' })
  create(@Body() dto: CreateWelfareRecordDto, @Req() req: Request) {
    const tenantId = this.tenantOrThrow(req);
    auditWelfare(this.auditService, req, 'CREATE', 'create');
    return this.service.create(tenantId, dto);
  }

  @Patch(':id')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'Update a welfare case status' })
  @ApiParam({ name: 'id', description: 'Welfare record UUID' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWelfareRecordDto,
    @Req() req: Request,
  ) {
    const tenantId = this.tenantOrThrow(req);
    auditWelfare(this.auditService, req, 'UPDATE', 'status', id);
    return this.service.updateStatus(tenantId, id, dto);
  }
}
