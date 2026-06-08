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
import { CounselingSessionsService } from './counseling-sessions.service';
import { CreateCounselingSessionDto } from './dto/create-counseling-session.dto';
import { UpdateCounselingSessionDto } from './dto/update-counseling-session.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuditService } from '../audit/audit.service';
import { COUNSELING_ROLES, auditCounseling } from './counseling.access';

/** Core counseling-session CRUD. Reads/aggregates live in the queries controller. */
@ApiTags('Counseling')
@ApiBearerAuth('supabase-jwt')
@Controller('counseling')
@UseGuards(SupabaseGuard, RolesGuard)
export class CounselingController {
  constructor(
    private readonly service: CounselingSessionsService,
    private readonly auditService: AuditService,
  ) {}

  private tenantOrThrow(req: Request): string {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Missing tenant context');
    return tenantId;
  }

  @Post('sessions')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'Schedule / record a counseling session' })
  create(@Body() dto: CreateCounselingSessionDto, @Req() req: Request) {
    const tenantId = this.tenantOrThrow(req);
    auditCounseling(this.auditService, req, 'CREATE', 'create');
    return this.service.create(tenantId, dto);
  }

  @Get('sessions')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'List counseling sessions (filterable)' })
  @ApiQuery({ name: 'studentId', required: false })
  @ApiQuery({ name: 'counselorId', required: false })
  @ApiQuery({ name: 'sessionType', required: false })
  @ApiQuery({ name: 'status', required: false })
  findAll(
    @Req() req: Request,
    @Query('studentId') studentId?: string,
    @Query('counselorId') counselorId?: string,
    @Query('sessionType') sessionType?: string,
    @Query('status') status?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const tenantId = this.tenantOrThrow(req);
    auditCounseling(this.auditService, req, 'READ', 'list');
    return this.service.findAll(tenantId, {
      studentId,
      counselorId,
      sessionType,
      status,
      startDate,
      endDate,
    });
  }

  @Patch('sessions/:id')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'Update a counseling session' })
  @ApiParam({ name: 'id', description: 'Session UUID' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCounselingSessionDto,
    @Req() req: Request,
  ) {
    const tenantId = this.tenantOrThrow(req);
    auditCounseling(this.auditService, req, 'UPDATE', 'update', id);
    return this.service.update(tenantId, id, dto);
  }
}
