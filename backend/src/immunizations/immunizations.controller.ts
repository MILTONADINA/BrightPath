import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
  ParseIntPipe,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ImmunizationsService } from './immunizations.service';
import { CreateImmunizationDto } from './dto/create-immunization.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuditService } from '../audit/audit.service';

const NURSE_ROLES = [UserRole.ADMIN, UserRole.NURSE, UserRole.PRINCIPAL];

@ApiTags('Immunizations')
@ApiBearerAuth('supabase-jwt')
@Controller('immunizations')
@UseGuards(SupabaseGuard, RolesGuard)
export class ImmunizationsController {
  constructor(
    private readonly service: ImmunizationsService,
    private readonly auditService: AuditService,
  ) {}

  private tenantOrThrow(req: Request): string {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Missing tenant context');
    return tenantId;
  }

  // R70: AWAITED — a READ of medical PII has no mutation row as evidence, and a
  // fire-and-forget write is dropped when the Vercel instance freezes post-response.
  private auditRead(
    req: Request,
    scope: string,
    studentId?: string,
  ): Promise<void> {
    return this.auditService.logAwait({
      tenantId: req.user?.tenant_id ?? '',
      userId: req.user?.sub ?? '',
      action: 'READ',
      resourceType: 'Immunization',
      resourceId: studentId,
      changes: { scope },
    });
  }

  @Post()
  @Roles(...NURSE_ROLES)
  @ApiOperation({ summary: 'Record an immunization' })
  @ApiResponse({ status: 201, description: 'Immunization recorded' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  create(@Body() dto: CreateImmunizationDto, @Req() req: Request) {
    return this.service.create(this.tenantOrThrow(req), dto);
  }

  @Get('upcoming')
  @Roles(...NURSE_ROLES)
  @ApiOperation({ summary: 'Vaccinations due within N days' })
  @ApiQuery({ name: 'daysAhead', required: false, example: 30 })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'after', required: false, type: String })
  @ApiResponse({ status: 200, description: 'Upcoming vaccinations' })
  async upcoming(
    @Req() req: Request,
    @Query('daysAhead', new ParseIntPipe({ optional: true }))
    daysAhead?: number,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('after') after?: string,
  ) {
    const tenantId = this.tenantOrThrow(req);
    await this.auditRead(req, 'upcoming');
    return this.service.upcoming(tenantId, daysAhead ?? 30, limit, after);
  }

  @Get('coverage')
  @Roles(...NURSE_ROLES)
  @ApiOperation({ summary: 'Per-vaccine coverage statistics' })
  @ApiQuery({
    name: 'vaccines',
    required: false,
    description: 'Comma-separated vaccine names',
  })
  @ApiResponse({ status: 200, description: 'Coverage statistics' })
  async coverage(@Req() req: Request, @Query('vaccines') vaccines?: string) {
    const tenantId = this.tenantOrThrow(req);
    await this.auditRead(req, 'coverage');
    const names = vaccines
      ? vaccines
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean)
      : undefined;
    return this.service.coverage(tenantId, names);
  }

  @Get('student/:studentId')
  @Roles(...NURSE_ROLES)
  @ApiOperation({ summary: "A student's immunization history" })
  @ApiParam({ name: 'studentId', description: 'Student UUID' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'after', required: false, type: String })
  @ApiResponse({ status: 200, description: 'Immunization history' })
  async findByStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: Request,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('after') after?: string,
  ) {
    const tenantId = this.tenantOrThrow(req);
    await this.auditRead(req, 'student-history', studentId);
    return this.service.findByStudent(tenantId, studentId, limit, after);
  }

  @Post(':id/verify')
  @Roles(...NURSE_ROLES)
  @ApiOperation({ summary: 'Mark an immunization as verified' })
  @ApiParam({ name: 'id', description: 'Immunization UUID' })
  @ApiResponse({ status: 201, description: 'Immunization verified' })
  @ApiResponse({ status: 404, description: 'Not found' })
  verify(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.service.verify(this.tenantOrThrow(req), id);
  }
}
