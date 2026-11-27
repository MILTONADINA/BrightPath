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
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { ImmunizationsService } from './immunizations.service';
import { CreateImmunizationDto } from './dto/create-immunization.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuditService } from '../audit/audit.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

const NURSE_ROLES = [UserRole.ADMIN, UserRole.NURSE, UserRole.PRINCIPAL];

@ApiTags('Immunizations')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('immunizations')
@UseGuards(SupabaseGuard, RolesGuard)
export class ImmunizationsController {
  constructor(
    private readonly service: ImmunizationsService,
    private readonly auditService: AuditService,
  ) {}

  private auditRead(
    req: RoleScopedRequest,
    scope: string,
    studentId?: string,
  ): Promise<void> {
    return this.auditService.logAwait({
      tenantId: requireTenantId(req.user?.tenant_id),
      userId: requireActorId(req.user?.sub),
      action: 'READ',
      resourceType: 'Immunization',
      resourceId: studentId,
      changes: { scope },
    });
  }

  @Post()
  @Roles(...NURSE_ROLES)
  @ApiOperation({ summary: 'Record an immunization' })
  create(@Body() dto: CreateImmunizationDto, @Req() req: RoleScopedRequest) {
    return this.service.create(
      requireTenantId(req.user?.tenant_id),
      dto,
      req.organizationScope,
    );
  }

  @Get('upcoming')
  @Roles(...NURSE_ROLES)
  @ApiOperation({ summary: 'Vaccinations due within N days' })
  @ApiQuery({ name: 'daysAhead', required: false, example: 30 })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'after', required: false, type: String })
  async upcoming(
    @Req() req: RoleScopedRequest,
    @Query('daysAhead', new ParseIntPipe({ optional: true }))
    daysAhead?: number,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('after') after?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    await this.auditRead(req, 'upcoming');
    return this.service.upcoming(
      tenantId,
      daysAhead ?? 30,
      limit,
      after,
      req.organizationScope,
    );
  }

  @Get('coverage')
  @Roles(...NURSE_ROLES)
  @ApiQuery({ name: 'vaccines', required: false })
  async coverage(
    @Req() req: RoleScopedRequest,
    @Query('vaccines') vaccines?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    await this.auditRead(req, 'coverage');
    const names = vaccines
      ? vaccines
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean)
      : undefined;
    return this.service.coverage(tenantId, names, req.organizationScope);
  }

  @Get('student/:studentId')
  @Roles(...NURSE_ROLES)
  @ApiParam({ name: 'studentId', description: 'Student UUID' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'after', required: false, type: String })
  async findByStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: RoleScopedRequest,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('after') after?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    await this.auditRead(req, 'student-history', studentId);
    return this.service.findByStudent(
      tenantId,
      studentId,
      limit,
      after,
      req.organizationScope,
    );
  }

  @Post(':id/verify')
  @Roles(...NURSE_ROLES)
  @ApiParam({ name: 'id', description: 'Immunization UUID' })
  verify(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.verify(
      requireTenantId(req.user?.tenant_id),
      id,
      req.organizationScope,
    );
  }
}
